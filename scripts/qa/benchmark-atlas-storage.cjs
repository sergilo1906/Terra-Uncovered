// Mesura lectures per vista amb marcadors i petjades sintètics. No obre la base personal.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const { Buffer } = require('node:buffer');
const { execFileSync } = require('node:child_process');
const Module = require('node:module');
const ts = require('typescript');

function loadTypescript(module, filename, source) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  module._compile(outputText, filename);
}

require.extensions['.ts'] = (module, filename) => loadTypescript(module, filename, fs.readFileSync(filename, 'utf8'));

const { migrate } = require('../../src/database/schema');
const { readStrokePages } = require('../../src/database/fogCells');
const { EXPLORATION_RADIUS_METERS } = require('../../src/exploration/config');
const { composePhysicalFog } = require('../../src/maps/fog');
const { readFogTiles } = require('../../src/maps/fogTiles');
const { spatialKey, tilesInBounds } = require('../../src/utils/spatialTiles');

// Si passem un commit mesurem les dues consultes amb la mateixa connexió i amb ordre alternat.
const reference = process.argv[2];
let previous;
if (reference) {
  if (!/^[0-9a-f]{7,40}$/.test(reference)) throw new Error('Cal un identificador de commit.');
  const filename = path.resolve(__dirname, '../../src/database/fogCells.ts');
  const source = execFileSync('git', ['show', `${reference}:src/database/fogCells.ts`], { encoding: 'utf8' });
  const baseline = new Module(filename, module);
  baseline.filename = filename;
  baseline.paths = module.paths;
  loadTypescript(baseline, filename, source);
  previous = baseline.exports.readStrokePages;
}

const center = { latitude: 51.899, longitude: -8.4715 };
const neighborhood = { west: -8.484, east: -8.458, south: 51.887, north: 51.91 };
const sizes = [1_000, 10_000, 100_000, 1_000_000];
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-atlas-storage-'));
const file = path.join(directory, 'synthetic.sqlite');
const sqlite = new DatabaseSync(file);
const db = {
  execAsync: async (sql) => sqlite.exec(sql),
  getFirstAsync: async (sql, ...args) => sqlite.prepare(sql).get(...args) ?? null,
  getAllAsync: async (sql, ...args) => sqlite.prepare(sql).all(...args),
  runAsync: async (sql, ...args) => sqlite.prepare(sql).run(...args),
};

const close = () => { sqlite.close(); fs.unlinkSync(file); fs.rmdirSync(directory); };

function median(samples) {
  return Number(samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)].toFixed(3));
}

function time(read) {
  let value;
  const samples = Array.from({ length: 15 }, () => {
    const start = performance.now();
    value = read();
    return performance.now() - start;
  });
  return { medianMs: median(samples), rows: value.length, bytes: Buffer.byteLength(JSON.stringify(value)) };
}

function samplePoint(index, near) {
  if (index < near) return {
    latitude: center.latitude + ((index % 10) - 5) * 0.0001,
    longitude: center.longitude + ((Math.floor(index / 10) % 10) - 5) * 0.00012,
  };
  return { latitude: (index * 0.618033988749895 % 1) * 120 - 60, longitude: (index * 0.414213562373095 % 1) * 354 - 177 };
}

async function readView(tile, readPages) {
  const start = performance.now();
  const pages = [];
  for await (const page of readPages(db, tile)) pages.push(page);
  return { pages, ms: performance.now() - start };
}

function measureMarkers() {
  const add = sqlite.prepare('INSERT INTO markers(name,category,latitude,longitude,created_at) VALUES(?,?,?,?,?)');
  const all = sqlite.prepare('SELECT id,name,category,latitude,longitude FROM markers ORDER BY created_at DESC,id DESC');
  const local = sqlite.prepare('SELECT id,name,category,latitude,longitude FROM markers WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?');
  let from = 0;
  return [10, 100, 1_000, 10_000].map((total) => {
    sqlite.exec('BEGIN IMMEDIATE');
    for (let index = from; index < total; index++) {
      const { latitude, longitude } = samplePoint(index, 10);
      add.run(`Punt ${index}`, 'viewpoint', latitude, longitude, index);
    }
    sqlite.exec('COMMIT');
    from = total;
    return { total, all: time(() => all.all()), view: time(() => local.all(neighborhood.south, neighborhood.north,
      neighborhood.west, neighborhood.east)) };
  });
}

async function main() {
  await migrate(db);
  const markers = measureMarkers();
  sqlite.prepare(`INSERT INTO trips
    (started_at,ended_at,mode,profile,last_lat,last_lng,last_accuracy,last_time)
    VALUES (1,1,'foreground','foreground',?,?,5,1)`).run(center.latitude, center.longitude);
  const add = sqlite.prepare(`INSERT INTO territory_strokes(trip_id,timestamp,latitude,longitude,discovery_radius,origin_lat,origin_lng,fog_key)
    VALUES(1,?,?,?,?,NULL,NULL,?)`);
  const [tile] = tilesInBounds({ west: center.longitude, east: center.longitude, south: center.latitude, north: center.latitude }, 14);
  let from = 0;
  const footprints = [];
  for (const count of sizes) {
    const started = performance.now();
    sqlite.exec('BEGIN IMMEDIATE');
    for (let index = from; index < count; index++) {
      const point = samplePoint(index, 240);
      add.run(index + 1, point.latitude, point.longitude, EXPLORATION_RADIUS_METERS, spatialKey(point));
    }
    sqlite.exec('COMMIT; PRAGMA wal_checkpoint(TRUNCATE)');
    const seedMs = Number((performance.now() - started).toFixed(3));
    from = count;
    const queries = [], baselineQueries = [], masks = [];
    let rows = 0, bytes = 0;
    for (let sample = 0; sample < 7; sample++) {
      const oldFirst = previous && sample % 2 === 0;
      const earlier = oldFirst ? await readView(tile, previous) : undefined;
      const { pages, ms } = await readView(tile, readStrokePages);
      queries.push(ms);
      if (previous) {
        const old = earlier ?? await readView(tile, previous);
        baselineQueries.push(old.ms);
        if (JSON.stringify(old.pages.flat()) !== JSON.stringify(pages.flat())) throw new Error('Les consultes han retornat petjades diferents.');
      }
      rows = pages.flat().length;
      const shape = performance.now();
      const loaded = await readFogTiles(tile, {
        legacy: async () => ({ ids: [], overflow: false }),
        async *strokes() { yield* pages; },
      }, () => false, { splits: 28 }, new Set(), new Map());
      const fog = composePhysicalFog(loaded);
      masks.push(performance.now() - shape);
      bytes = Buffer.byteLength(JSON.stringify(fog));
    }
    const integrity = Object.values(sqlite.prepare('PRAGMA quick_check').get())[0];
    if (globalThis.gc) globalThis.gc();
    footprints.push({ count, localRows: rows, seedMs, baselineReadMedianMs: previous ? median(baselineQueries) : undefined,
      readMedianMs: median(queries), maskMedianMs: median(masks),
      geoJsonBytes: bytes, sqliteBytes: fs.statSync(file).size, rssMiB: Math.round(process.memoryUsage().rss / 1024 ** 2), integrity });
  }
  console.log(JSON.stringify({ reference, markers, footprints }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(close);
