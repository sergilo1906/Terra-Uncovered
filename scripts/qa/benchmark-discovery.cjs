/* Mesura SQLite local amb catàlegs reals i files sintètiques que mai no es distribueixen a l'aplicació. */
const { existsSync, writeFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { performance } = require('node:perf_hooks');
const { catalogNameQuery } = require('../../src/utils/catalogNames.ts');

const output = process.argv[2];
const repetitions = 15;

function measure(statement, params) {
  const times = [];
  let rows = 0;
  for (let trial = 0; trial < repetitions; trial++) {
    const time = performance.now();
    rows = statement.all(...params).length;
    times.push(performance.now() - time);
  }
  const firstMs = times[0];
  times.sort((a, b) => a - b);
  return { firstMs, p50Ms: times[Math.floor(times.length / 2)], p90Ms: times[Math.floor(times.length * 0.9)], rows };
}

function search(db, count, term) {
  const names = catalogNameQuery(term, ['en', 'es', 'name']);
  const old = db.prepare(`SELECT * FROM places WHERE en LIKE ? OR es LIKE ? OR name LIKE ?
    ORDER BY CASE WHEN dwell>0 THEN 0 ELSE 1 END,score DESC,id LIMIT 16`);
  const updated = db.prepare(`SELECT * FROM places WHERE ${names.where} ORDER BY ${names.rank},score DESC,id LIMIT 24`);
  const approximate = '%' + term + '%';
  return { count, term, before: measure(old, [approximate, approximate, approximate]), after: measure(updated, names.values) };
}

function directory(db, count) {
  const reads = [];
  for (const offset of new Set([0, Math.floor(count / 2), Math.max(0, count - 65)])) {
    const list = db.prepare(`SELECT * FROM entities WHERE country='TST' AND kind NOT IN ('country','zone','reference','dispute')
      AND json_extract(detail,'$.parent')=? ORDER BY en COLLATE NOCASE,id LIMIT 65 OFFSET ?`);
    reads.push({ offset, ...measure(list, ['region:TST:1', offset]) });
  }
  return { count, reads };
}

function synthetic(count, run) {
  const db = new DatabaseSync(':memory:');
  const rssBefore = process.memoryUsage().rss;
  try {
    db.exec(`CREATE TABLE places (id TEXT PRIMARY KEY, en TEXT, es TEXT, name TEXT, score INTEGER, dwell INTEGER);
      CREATE TABLE entities(id TEXT PRIMARY KEY,country TEXT,kind TEXT,en TEXT,detail TEXT);
      CREATE INDEX entity_country_kind ON entities(country,kind); BEGIN`);
    const place = db.prepare('INSERT INTO places VALUES(?,?,?,?,?,?)');
    const territory = db.prepare('INSERT INTO entities VALUES(?,?,?,?,?)');
    for (let id = 0; id < count; id++) {
      const name = id % 17 === 0 ? `São Paulo ${id}` : `Reference ${id}`;
      place.run(String(id), name, name, name, id % 40, id % 3 ? 180_000 : 0);
      territory.run(String(id), 'TST', 'municipality', name, '{"parent":"region:TST:1"}');
    }
    db.exec('COMMIT');
    return { ...run(db, count), rssDeltaBytes: process.memoryUsage().rss - rssBefore };
  } finally { db.close(); }
}

function packageBatch(codes, cancelAfter = Infinity) {
  const term = 'cork';
  const names = catalogNameQuery(term, ['en', 'es', 'name']);
  const start = performance.now();
  let firstMs;
  let opened = 0;
  let rows = 0;
  for (let offset = 0; offset < codes.length && opened < cancelAfter; offset += 3) {
    const connections = codes.slice(offset, offset + 3).map((code) =>
      new DatabaseSync(`catalogs/landmarks/${code}.db`, { readOnly: true }));
    opened += connections.length;
    try {
      for (const db of connections) {
        const found = db.prepare(`SELECT id FROM places WHERE ${names.where} ORDER BY ${names.rank},score DESC,id LIMIT 24`)
          .all(...names.values).length;
        if (found && firstMs === undefined) firstMs = performance.now() - start;
        rows += found;
      }
    } finally { for (const db of connections) db.close(); }
  }
  return { codes, opened, skipped: codes.length - opened, rows, firstMs, totalMs: performance.now() - start };
}

const sample = 'IRL ESP DEU GBR JPN USA FRA PRT ITA CAN MEX ARG BRA CHL POL CZE AUT BEL NLD NOR FIN SWE LVA LTU EST KEN ZAF CIV NZL AUS'.split(' ');
const versionDB = new DatabaseSync(':memory:');
const sqlite = versionDB.prepare('SELECT sqlite_version() AS version').get().version;
versionDB.close();

const results = {
  node: process.version,
  sqlite,
  repetitions,
  localCatalogs: ['world', 'ESP', 'IRL'].map((code) => {
    const db = new DatabaseSync(`assets/landmarks/${code}.db`, { readOnly: true });
    try { return { code, ...search(db, db.prepare('SELECT count(*) AS count FROM places').get().count, code === 'IRL' ? 'cork' : 'barcelona') }; }
    finally { db.close(); }
  }),
  directory: [50, 250, 1_000, 10_000].map((count) => synthetic(count, directory)),
  places: [1_000, 10_000, 100_000].map((count) => synthetic(count, (db, rows) => search(db, rows, 'sao paulo'))),
  ...(sample.every((code) => existsSync(`catalogs/landmarks/${code}.db`))
    ? { packageBatches: { complete: packageBatch(sample), cancelled: packageBatch(sample, 3) } } : {}),
};
const report = JSON.stringify(results, null, 2);
if (output) writeFileSync(output, report + '\n');
process.stdout.write(report + '\n');
