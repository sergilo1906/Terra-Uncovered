// Mesura un trasllat amb SQLite i AES-GCM reals. Només genera dades sintètiques al directori de proves.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
const { randomBytes, createCipheriv, createDecipheriv } = require('node:crypto');
const { Buffer } = require('node:buffer');
const { performance } = require('node:perf_hooks');
const Module = require('node:module');
const ts = require('typescript');
const { gridDisk, latLngToCell } = require('h3-js');

const readFileSync = require('node:fs').readFileSync;
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};

// Reutilitzem el format de l'app. En Windows substituïm únicament la crida al mòdul natiu d'Expo.
const load = Module._load;
Module._load = function (request, ...args) {
  if (request !== 'expo-crypto') return load.call(this, request, ...args);
  return {
    getRandomBytesAsync: async (size) => randomBytes(size),
    AESEncryptionKey: { import: async (hex) => Buffer.from(hex, 'hex') },
    AESSealedData: { fromCombined: (data) => data },
    aesEncryptAsync: async (data, key, { additionalData }) => {
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, nonce);
      cipher.setAAD(additionalData);
      const sealed = Buffer.concat([nonce, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
      return { combined: async () => sealed };
    },
    aesDecryptAsync: async (data, key, { additionalData }) => {
      const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
      cipher.setAAD(additionalData);
      cipher.setAuthTag(data.subarray(-16));
      return Buffer.concat([cipher.update(data.subarray(12, -16)), cipher.final()]);
    },
  };
};

const { migrate } = require('../src/database/schema');
const { backupApplicationId, backupVersion, validateBackup } = require('../src/database/backupValidation');
const { describeCell } = require('../src/exploration/footprint');
const { spatialKey, tilesInBounds } = require('../src/utils/spatialTiles');
const { readStrokePages } = require('../src/database/fogCells');
const { newRecoveryKey, encryptBackup, decryptBackup } = require('../src/services/backupCipher');
Module._load = load;

const sample = { latitude: 51.898, longitude: -8.473 };
const firstTime = 1_790_000_000_000;
const syntheticPhoto = Buffer.alloc(196_608, 83).toString('base64');

function bridge(connection) {
  return {
    execAsync: async (sql) => connection.exec(sql),
    getAllAsync: async (sql, ...args) => connection.prepare(sql).all(...args),
    getFirstAsync: async (sql, ...args) => connection.prepare(sql).get(...args) ?? null,
    runAsync: async (sql, ...args) => connection.prepare(sql).run(...args),
  };
}

async function dataset(file, entries) {
  await (await fs.open(file, 'wx')).close();
  const sqlite = new DatabaseSync(file);
  const db = bridge(sqlite);
  await migrate(db);
  sqlite.exec('BEGIN IMMEDIATE');
  const addTrip = sqlite.prepare(`INSERT INTO trips(id,started_at,ended_at,mode,profile,meters,duration_ms,title)
    VALUES(?,?,?,?,?,?,?,?)`);
  const addPhoto = sqlite.prepare('INSERT INTO trip_photos(trip_id,base64) VALUES(?,?)');
  const trips = Math.max(16, Math.ceil(entries / 10_000));
  for (let i = 1; i <= trips; i++) {
    const time = firstTime + i * 50_000_000;
    addTrip.run(i, time, time + 45_000_000, 'foreground', 'foreground', 3500, 3_500_000, 'Expedició de prova');
    if (i <= 16) addPhoto.run(i, syntheticPhoto);
  }
  const addPoint = sqlite.prepare(`INSERT INTO route_points(trip_id,timestamp,latitude,longitude,accuracy,segment)
    VALUES (?,?,?,?,?,?)`);
  const addStroke = sqlite.prepare('INSERT INTO territory_strokes VALUES (?,?,?,?,?,?,?,?)');
  for (let index = 0; index < entries; index++) {
    const trip = 1 + Math.floor(index / 10_000);
    const at = firstTime + trip * 50_000_000 + 2_000 * (index % 10_000);
    const longitude = sample.longitude + (index % 3_000) * .000002;
    const latitude = sample.latitude + (index % 850) * .000002;
    addPoint.run(trip, at, latitude, longitude, 5, 0);
    if (index % 4 === 0) addStroke.run(trip, at, latitude, longitude, 40, latitude, longitude - .000035,
      spatialKey({ latitude, longitude }));
  }
  const addCell = sqlite.prepare('INSERT INTO cells(id,latitude,longitude,area,tile_key,first_discovered_at,last_visited_at) VALUES(?,?,?,?,?,?,?)');
  for (const id of gridDisk(latLngToCell(sample.latitude, sample.longitude, 13), 44)) {
    const point = describeCell(id);
    addCell.run(id, point.latitude, point.longitude, point.area, spatialKey(point), firstTime, firstTime);
  }
  const addAward = sqlite.prepare(`INSERT INTO unlock_awards(territory,kind,name_en,name_es,unlocked_at,method,rules_version,catalog_version,requirements)
    VALUES(?,'region',?,?,?,'traveler',1,1,'{}')`);
  const addVisit = sqlite.prepare("INSERT INTO poi_visits VALUES (?, ?, ?, 'culture', ?, ?, 180000, 1, '[\"country:IRL\"]', 1)");
  for (let i = 1; i <= 230; i++) addAward.run(`region:LAB:${i}`, 'Sample', 'Muestra', firstTime + i);
  for (let i = 1; i <= 2500; i++) addVisit.run(`poi:LAB:${i}`, 'Sample', 'Muestra', firstTime + i, firstTime + i);
  sqlite.exec(`UPDATE statistics SET cells=(SELECT COUNT(*) FROM cells),area=(SELECT SUM(area) FROM cells),
    meters=(SELECT SUM(meters) FROM trips),trips=(SELECT COUNT(*) FROM trips) WHERE id=1;
    PRAGMA application_id=${backupApplicationId}; COMMIT; PRAGMA wal_checkpoint(TRUNCATE)`);
  return sqlite;
}

async function fileReader(file) {
  const handle = await fs.open(file, 'r');
  return { close: () => handle.close(), async readBytes(size) {
    const block = Buffer.allocUnsafe(size);
    const { bytesRead } = await handle.read(block);
    return block.subarray(0, bytesRead);
  } };
}

async function fileWriter(file, sampleMemory) {
  const handle = await fs.open(file, 'wx');
  return { close: () => handle.close(), async writeBytes(bytes) {
    await handle.writeFile(bytes);
    sampleMemory();
  } };
}

function summary(db) {
  return db.prepare(`SELECT (SELECT COUNT(*) FROM route_points) locations,
    (SELECT COUNT(*) FROM territory_strokes) strokes,(SELECT COUNT(*) FROM cells) cells,
    (SELECT COUNT(*) FROM unlock_awards) awards,(SELECT COUNT(*) FROM poi_visits) visits,
    (SELECT COUNT(*) FROM trips) trips,(SELECT COUNT(*) FROM trip_photos) photos,
    (SELECT SUM(area) FROM cells) area,(SELECT SUM(meters) FROM trips) meters,
    (SELECT MIN(timestamp) FROM route_points) firstFix,(SELECT MAX(timestamp) FROM route_points) lastFix,
    (SELECT SUM(timestamp % 100000000) FROM route_points) dateCheck`).get();
}

async function measure(output, count) {
  const dir = path.join(output, String(count));
  await fs.mkdir(dir);
  let peak = process.memoryUsage().rss;
  const memory = () => { peak = Math.max(peak, process.memoryUsage().rss); };
  const now = () => performance.now();
  const original = path.join(dir, 'original.sqlite');
  const copy = path.join(dir, 'snapshot.sqlite');
  const encrypted = path.join(dir, 'copy.terra');
  const decoded = path.join(dir, 'incoming.sqlite');
  const target = path.join(dir, 'restored.sqlite');
  const sqlite = await dataset(original, count);
  const expected = summary(sqlite);
  memory();
  const tile = tilesInBounds({ west: sample.longitude, east: sample.longitude, south: sample.latitude, north: sample.latitude }, 14)[0];
  const strokeRead = now();
  let pageRows = 0;
  for await (const page of readStrokePages(bridge(sqlite), tile)) pageRows += page.length;
  const queryMs = now() - strokeRead;
  const snapshotStart = now();
  await backup(sqlite, copy);
  const snapshotMs = now() - snapshotStart;
  sqlite.close();
  const key = await newRecoveryKey();
  const source = await fileReader(copy);
  const seal = await fileWriter(encrypted, memory);
  const bytes = (await fs.stat(copy)).size;
  const encryptStart = now();
  try { await encryptBackup(source, seal, bytes, key); }
  finally { await Promise.all([source.close(), seal.close()]); }
  const encryptMs = now() - encryptStart;
  const storedBytes = (await fs.stat(encrypted)).size;
  const cipher = await fileReader(encrypted);
  const plain = await fileWriter(decoded, memory);
  const decryptStart = now();
  try { await decryptBackup(cipher, plain, storedBytes, key); }
  finally { await Promise.all([cipher.close(), plain.close()]); }
  const decryptMs = now() - decryptStart;
  const incoming = new DatabaseSync(decoded);
  const reference = new DatabaseSync(':memory:');
  await migrate(bridge(reference));
  const validateStart = now();
  await backupVersion(bridge(incoming));
  await validateBackup(bridge(incoming), bridge(reference));
  const validateMs = now() - validateStart;
  reference.close();
  const restoreStart = now();
  await backup(incoming, target);
  const restored = new DatabaseSync(target);
  const intact = JSON.stringify(summary(restored)) === JSON.stringify(expected) &&
    restored.prepare('PRAGMA quick_check').get().quick_check === 'ok';
  const restoreMs = now() - restoreStart;
  memory();
  restored.close();
  incoming.close();
  if (!intact) throw Error('La còpia de prova no conserva totes les dades.');
  return { ...expected, bytes, storedBytes, queryMs, pageRows, snapshotMs, encryptMs, decryptMs, validateMs, restoreMs,
    modeledExportTemporaryBytes: bytes + storedBytes, rssPeakMiB: peak / 1_048_576, intact };
}

(async () => {
  const parent = process.argv[2] ?? os.tmpdir();
  const output = await fs.mkdtemp(path.join(parent, 'terra-backup-bench-'));
  const results = [];
  for (const count of [10_000, 100_000, 1_000_000]) {
    global.gc?.();
    results.push(await measure(output, count));
  }
  console.log(JSON.stringify({ output, results }, null, 2));
})().catch((error) => { console.error(error); process.exitCode = 1; });
