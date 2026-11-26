// Mesura SQLite i la geometria real de la boira sense carregar React Native.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Buffer } = require('node:buffer');
const ts = require('typescript');
const { DatabaseSync } = require('node:sqlite');
const { performance } = require('node:perf_hooks');
const { gridDiskDistances, latLngToCell } = require('h3-js');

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
const { readCellsForTile } = require('../src/database/fogCells');
const { describeCell } = require('../src/exploration/footprint');
const { collection, fogOutsideRegions, worldBounds } = require('../src/maps/fog');
const { hasFogDetail, readFogTiles } = require('../src/maps/fogTiles');
const { fogPlan, spatialKey } = require('../src/utils/spatialTiles');

const center = { longitude: -15.43675, latitude: 28.12611 };
const counts = [1_000, 10_000, 100_000];
const repetitions = 7;

function around(width, height) {
  return { west: center.longitude - width, east: center.longitude + width,
    south: center.latitude - height, north: center.latitude + height };
}

// Les cel·les són vàlides i deixen forats per provar una màscara més fragmentada.
function sampleCells() {
  const origin = latLngToCell(center.latitude, center.longitude, 11);
  const ids = gridDiskDistances(origin, 245).flat().filter((_, index) => index % 3 !== 2).slice(0, 100_000);
  if (new Set(ids).size !== 100_000) throw Error('La mostra no té 100.000 cel·les úniques.');
  return ids;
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

async function prepareDataset(file, ids) {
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
  let bytes = 0;
  for (let repetition = 0; repetition < repetitions; repetition++) {
    let candidates = 0;
    const start = performance.now();
    const cpuStart = process.cpuUsage();
    const tiles = [];
    const budget = { splits: 14 };
    for (const tile of fogPlan(bounds, zoom)) {
      const part = await readFogTiles(tile, async (region, overview, limit) => {
        const result = await readCellsForTile(db, region, overview, limit);
        candidates += result.ids.length;
        return result;
      }, () => false, budget, hasFogDetail(zoom));
      tiles.push(...part.filter(({ cells }) => cells.length));
    }
    const geometry = collection([
      ...fogOutsideRegions(tiles.map(({ region }) => region.bounds)),
      ...tiles.flatMap(({ features }) => features),
    ]);
    bytes = Buffer.byteLength(JSON.stringify(geometry));
    const resources = process.cpuUsage(cpuStart);
    elapsed.push(performance.now() - start);
    cpu.push((resources.user + resources.system) / 1000);
    renderedCells = Math.max(renderedCells, candidates);
  }
  return {
    medianMs: percentile(elapsed, 0.50), p95Ms: percentile(elapsed, 0.95),
    cpuMedianMs: percentile(cpu, 0.50), candidates: renderedCells, geoJsonBytes: bytes,
  };
}

async function main() {
  const output = process.argv[2] ? path.resolve(process.argv[2]) : fs.mkdtempSync(path.join(os.tmpdir(), 'terra-fog-'));
  fs.mkdirSync(output, { recursive: true });
  const ids = sampleCells();
  const results = [];
  for (const count of counts) {
    const file = path.join(output, 'fog-' + count + '.sqlite');
    await prepareDataset(file, ids.slice(0, count));
    const { db, sqlite } = connection(file);
    const world = await measure(db, worldBounds, 1);
    const city = await measure(db, around(0.12, 0.09), 11);
    const street = await measure(db, around(0.009, 0.012), 15);
    sqlite.close();
    if (globalThis.gc) globalThis.gc();
    results.push({
      cells: count, sqliteBytes: fs.statSync(file).size, world, city, street,
      rssMiB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    });
  }
  console.log(JSON.stringify({ runsPerView: repetitions, output, results }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
