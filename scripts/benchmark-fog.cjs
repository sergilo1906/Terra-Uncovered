// Mesura SQLite i la geometria real de la boira sense carregar React Native.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Buffer } = require('node:buffer');
const ts = require('typescript');
const { DatabaseSync } = require('node:sqlite');
const { performance } = require('node:perf_hooks');
const { gridDiskDistances, gridDisk, latLngToCell } = require('h3-js');

// El programa reutilitza l'aplicació en TypeScript. No modifica els fitxers originals.
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  } });
  module._compile(outputText, filename);
};

const { migrate } = require('../src/database/schema');
const { readCellsForTile, readOverviewPoints, readStrokePages } = require('../src/database/fogCells');
const { describeCell } = require('../src/exploration/footprint');
const { exploreFix } = require('../src/exploration/engine');
const { destination } = require('../src/exploration/sphere');
const { EXPLORATION_RADIUS_METERS } = require('../src/exploration/config');
const { composeBlockFog, composePhysicalFog, worldBounds } = require('../src/maps/fog');
const { extendFogTile, hasFogDetail, readFogTiles } = require('../src/maps/fogTiles');
const { childTiles, fogPlan, spatialKey, tilesInBounds } = require('../src/utils/spatialTiles');

const center = { longitude: -15.43675, latitude: 28.12611 };
const counts = [1_000, 10_000, 100_000, 1_000_000];
const repetitions = 7;

function sampleStrokes() {
  let from = null;
  return Array.from({ length: 240 }, (_, index) => {
    const to = destination(from ?? center, 12, index / 62);
    const stroke = { tripId: 1, timestamp: index * 4000 + 1, from, to, radius: EXPLORATION_RADIUS_METERS };
    from = to;
    return stroke;
  });
}

function around(width, height) {
  return { west: center.longitude - width, east: center.longitude + width,
    south: center.latitude - height, north: center.latitude + height };
}

// Les cel·les són vàlides i deixen forats per provar una màscara més fragmentada.
function sampleCells() {
  const origin = latLngToCell(center.latitude, center.longitude, 11);
  const ids = gridDiskDistances(origin, 245).flat().filter((_, index) => index % 3 !== 2).slice(0, 100_000);
  if (new Set(ids).size !== 100_000) throw Error('La mostra no té 100.000 cel·les úniques.');
  const all = new Set(ids);
  const distant = latLngToCell(center.latitude + 0.8, center.longitude + 0.8, 11);
  for (const id of gridDisk(distant, 560)) {
    all.add(id);
    if (all.size === counts.at(-1)) break;
  }
  if (all.size !== counts.at(-1)) throw Error('Mostra incompleta.');
  return [...all];
}

function connection(file) {
  const sqlite = new DatabaseSync(file);
  const db = {
    execAsync: async (sql) => sqlite.exec(sql),
    getFirstAsync: async (sql, ...args) => sqlite.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql, ...args) => sqlite.prepare(sql).all(...args),
    runAsync: async (sql, ...args) => sqlite.prepare(sql).run(...args),
  };
  return { db, sqlite };
}

async function prepareDataset(file, ids, strokes) {
  // El mode exclusiu evita substituir un fitxer si ja hi ha una còpia amb el mateix nom.
  fs.closeSync(fs.openSync(file, 'wx'));
  const { db, sqlite } = connection(file);
  await migrate(db);
  sqlite.exec('BEGIN IMMEDIATE');
  const insert = sqlite.prepare('INSERT INTO cells (id, latitude, longitude, area, tile_key) VALUES (?, ?, ?, ?, ?)');
  for (const id of ids) {
    const cell = describeCell(id);
    insert.run(id, cell.latitude, cell.longitude, cell.area, spatialKey(cell));
  }
  // Només es fa servir per obrir la vista al centre de la mostra quan l'APK de depuració importa aquest fitxer.
  sqlite.prepare(`INSERT INTO trips
    (started_at, ended_at, mode, profile, last_lat, last_lng, last_accuracy, last_time)
    VALUES (1, 1, 'foreground', 'foreground', ?, ?, 5, 1)`).run(center.latitude, center.longitude);
  const addFootprint = sqlite.prepare(`INSERT INTO route_points
    (trip_id, timestamp, latitude, longitude, accuracy, segment, discovery_radius, origin_lat, origin_lng, fog_key)
    VALUES (1, ?, ?, ?, 5, 0, ?, ?, ?, ?)`);
  for (const stroke of strokes) {
    addFootprint.run(stroke.timestamp, stroke.to.latitude, stroke.to.longitude, stroke.radius,
      stroke.from?.latitude ?? null, stroke.from?.longitude ?? null, spatialKey(stroke.to));
  }
  sqlite.exec('COMMIT; PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE');
  sqlite.close();
}

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(fraction * sorted.length) - 1] * 10) / 10;
}

async function measure(db, bounds, zoom) {
  const elapsed = [];
  const cpu = [];
  let renderedCells = 0;
  let loadedStrokes = 0;
  let bytes = 0;
  for (let repetition = 0; repetition < repetitions; repetition++) {
    let candidates = 0;
    let strokes = 0;
    const start = performance.now();
    const cpuStart = process.cpuUsage();
    const tiles = [];
    const budget = { splits: 28 };
    for (const tile of hasFogDetail(zoom) ? fogPlan(bounds, zoom) : []) {
      const part = await readFogTiles(tile, {
        legacy: async (region, limit) => {
          const result = await readCellsForTile(db, region, limit);
          candidates += result.ids.length;
          return result;
        },
        async *strokes(region) {
          for await (const page of readStrokePages(db, region)) {
            strokes += page.length;
            yield page;
          }
        },
      }, () => false, budget, new Set(), new Map());
      tiles.push(...part.filter(({ terrain }) => terrain.length));
    }
    const geometry = (process.argv.includes('--blocks') ? composeBlockFog : composePhysicalFog)(tiles);
    bytes = Buffer.byteLength(JSON.stringify(geometry));
    const resources = process.cpuUsage(cpuStart);
    elapsed.push(performance.now() - start);
    cpu.push((resources.user + resources.system) / 1000);
    renderedCells = Math.max(renderedCells, candidates);
    loadedStrokes = Math.max(loadedStrokes, strokes);
  }
  return {
    medianMs: percentile(elapsed, 0.50), p95Ms: percentile(elapsed, 0.95),
    cpuMedianMs: percentile(cpu, 0.50), legacyCandidates: renderedCells, loadedStrokes, geoJsonBytes: bytes,
  };
}

async function measureUpdates(strokes) {
  const [region] = tilesInBounds(around(0, 0), 14);
  let [tile] = await readFogTiles(region, { legacy: async () => ({ ids: [], overflow: false }), async *strokes() { return; } },
    () => false, { splits: 0 }, new Set(), new Map());
  const elapsed = [];
  for (const stroke of strokes) {
    const start = performance.now();
    tile = extendFogTile(tile, [stroke]);
    composePhysicalFog([tile]);
    elapsed.push(performance.now() - start);
  }
  return { observations: elapsed.length, medianMs: percentile(elapsed, 0.50), p95Ms: percentile(elapsed, 0.95) };
}

async function measureOverview(db) {
  const keys = fogPlan(worldBounds, 1).flatMap(childTiles).map(({ key }) => key);
  const durations = [];
  let places = 0;
  for (let i = 0; i < repetitions; i++) {
    const start = performance.now();
    places = (await readOverviewPoints(db, keys)).length;
    durations.push(performance.now() - start);
  }
  return { places, requestedTiles: keys.length, medianMs: percentile(durations, 0.5), p95Ms: percentile(durations, 0.95) };
}

function measureGps() {
  const samples = [];
  const elapsed = [];
  let previous = { ...center, accuracy: 5, timestamp: 1 };
  let anchor = null;
  // Tres hores de lectures, amb trams a peu i en moviment més ràpid.
  for (let index = 1; index <= 3_600; index++) {
    const fix = { ...destination(previous, index % 180 < 120 ? 5 : 36, index / 760),
      accuracy: 5, timestamp: previous.timestamp + 3_000 };
    const now = performance.now();
    const result = exploreFix(anchor, fix, previous);
    elapsed.push(performance.now() - now);
    if (result?.stroke) anchor = fix;
    if (result) previous = fix;
    if (index % 600 === 0) samples.push(Math.round(process.memoryUsage().heapUsed / 1_048_576));
  }
  return { observations: elapsed.length, hours: 3, medianMs: percentile(elapsed, 0.5), p95Ms: percentile(elapsed, 0.95), heapSamplesMiB: samples };
}

async function main() {
  const output = process.argv[2] ? path.resolve(process.argv[2]) : fs.mkdtempSync(path.join(os.tmpdir(), 'terra-fog-'));
  const reuse = process.argv.includes('--reuse');
  fs.mkdirSync(output, { recursive: true });
  const ids = sampleCells();
  const strokes = sampleStrokes();
  const results = [];
  for (const count of counts) {
    const file = path.join(output, 'fog-' + count + '.sqlite');
    if (!reuse) await prepareDataset(file, ids.slice(0, count), strokes);
    else if (!fs.existsSync(file)) throw Error(`Mostra absent: ${file}`);
    const opened = performance.now();
    const { db, sqlite } = connection(file);
    await migrate(db);
    const openMs = Number((performance.now() - opened).toFixed(2));
    const world = await measure(db, worldBounds, 1);
    const overview = await measureOverview(db);
    const city = await measure(db, around(0.04, 0.045), 12);
    const street = await measure(db, around(0.009, 0.012), 15);
    const integrity = Object.values(sqlite.prepare('PRAGMA quick_check').get())[0];
    sqlite.close();
    if (globalThis.gc) globalThis.gc();
    results.push({
      cells: count, sqliteBytes: fs.statSync(file).size, openMs, integrity, world, overview, city, street,
      rssMiB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    });
  }
  console.log(JSON.stringify({ runsPerView: repetitions, output, results, incremental: await measureUpdates(strokes), gps: measureGps() }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
