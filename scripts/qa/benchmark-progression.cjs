/* Banc local amb SQLite. Les dades sintètiques viuen en memòria i no entren a l'APK. */
const { readFileSync, writeFileSync } = require('node:fs');
const { performance } = require('node:perf_hooks');
const { DatabaseSync } = require('node:sqlite');
const { passportSummaryQuery, historicalAreaQuery } = require('../../src/database/progressReadSql.ts');
const calendar = require('../../src/utils/calendar.ts');
const ts = require('typescript');

const repetitions = 7;
function measure(run) {
  const times = [];
  let value;
  for (let attempt = 0; attempt < repetitions; attempt++) {
    const start = performance.now();
    value = run();
    times.push(performance.now() - start);
  }
  const firstMs = times[0];
  times.sort((a, b) => a - b);
  return { firstMs, p50Ms: times[Math.floor(times.length / 2)], maxMs: times.at(-1), value };
}

function isolated(run) {
  global.gc?.();
  const before = process.memoryUsage().rss;
  const db = new DatabaseSync(':memory:');
  try { return { ...run(db), rssDeltaBytes: process.memoryUsage().rss - before }; }
  finally { db.close(); }
}

function passport(rows) {
  return isolated((db) => {
    db.exec(`CREATE TABLE visited_places(kind,id,first_seen_at); CREATE TABLE geography_visits(territory_id,first_seen_at);
      CREATE TABLE unlock_awards(territory,kind,unlocked_at); CREATE TABLE poi_visits(place TEXT PRIMARY KEY,first_at,last_at,
      category,name_en,name_es,territories,visits INTEGER,version INTEGER,dwell INTEGER) WITHOUT ROWID;
      WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<${rows})
      INSERT INTO poi_visits SELECT printf('poi:%08d',i),1700000000000+i,1700000000000+i,
      'history','Landmark '||i,'Lugar '||i,'["country:IRL"]',1,1,180000 FROM seq;`);
    const details = db.prepare('SELECT * FROM poi_visits ORDER BY first_at DESC,place');
    const summary = db.prepare(passportSummaryQuery(false));
    return { rows, beforeCount: measure(() => details.all().filter((row) => row.category !== 'city').length),
      afterCount: measure(() => summary.get('{}', '{}', '{}', '[]').total),
      sortDetails: measure(() => details.all().sort((a, b) => a.name_en.localeCompare(b.name_en)).length) };
  });
}

const progressSource = readFileSync('src/database/achievements.ts', 'utf8');
const progressQuery = /export const progressQuery = `([^`]+)`/.exec(progressSource)[1];

function expeditions(rows) {
  return isolated((db) => {
    db.exec(`CREATE TABLE statistics(id,cells,area,meters,trips,longest);
      INSERT INTO statistics VALUES (1,100,10000,5000,${rows},5000);
      CREATE TABLE expedition_archive(id INTEGER PRIMARY KEY,finished_day,meters);
      CREATE INDEX expedition_archive_finished ON expedition_archive(finished_day) WHERE finished_day IS NOT NULL;
      CREATE TABLE daily_exploration(day TEXT PRIMARY KEY,observed,meters,area,duration_ms);
      CREATE TABLE visited_places(kind,id,first_seen_at);
      CREATE TABLE achievements(id TEXT PRIMARY KEY,unlocked_at);
      WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<${rows})
      INSERT INTO expedition_archive SELECT i,date('2020-01-01','+'||(i%1825)||' days'),1000+i FROM seq;`);
    const summary = db.prepare(progressQuery);
    const archive = db.prepare('SELECT COUNT(*) AS trips FROM expedition_archive WHERE finished_day>=? AND finished_day<?');
    const ids = db.prepare('SELECT id FROM achievements');
    const { achievements } = require('../../src/services/achievements.ts');
    const write = db.prepare('INSERT INTO achievements VALUES (?,1)');
    for (const badge of achievements) write.run(badge.id);
    return { rows, summary: measure(() => summary.get().completedLongest), completedMonth: measure(() => archive.get('2020-02-01', '2020-03-01').trips),
      oldAlreadyCompleted: measure(() => { summary.get(); return ids.all().length; }),
      newAlreadyCompleted: measure(() => ids.all().length) };
  });
}

function terrain(rows) {
  return isolated((db) => {
    db.exec(`CREATE TABLE cells(id INTEGER PRIMARY KEY,area,first_discovered_at);
      CREATE INDEX cells_first_discovered ON cells(first_discovered_at) WHERE first_discovered_at IS NOT NULL;
      CREATE TABLE daily_exploration(day TEXT PRIMARY KEY,area);
      WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<${rows})
      INSERT INTO cells SELECT i,25,1700000000000+i FROM seq;
      INSERT INTO daily_exploration VALUES ('2024-01-01',${rows}*25);`);
    const before = db.prepare('SELECT 1 FROM cells WHERE first_discovered_at IS NULL LIMIT 1');
    const after = db.prepare(historicalAreaQuery);
    return { rows, oldIncompleteHistory: measure(() => !!before.get()),
      newIncompleteHistory: measure(() => rows * 25 - after.get().area > .001) };
  });
}

function chart() {
  // Executem l'agrupador del projecte sense carregar React Native ni mesclar la transpilació amb la mesura.
  const source = readFileSync('src/utils/chartPeriods.ts', 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const report = {};
  Function('require', 'exports', code)(() => calendar, report);
  const start = new Date(2026, 0, 1);
  const bins = report.chartPeriods('year', start, new Date(2027, 0, 1));
  const days = Array.from({ length: 365 }, (_, i) => ({ day: calendar.dayKey(new Date(2026, 0, i + 1)), area: i + 1 }));
  const old = measure(() => bins.map(({ from, to }) => days.reduce((sum, row) => row.day >= from && row.day < to ? sum + row.area : sum, 0)));
  const updated = measure(() => report.chartAreas(bins, days));
  if (JSON.stringify(old.value) !== JSON.stringify(updated.value)) throw Error('Les dues agrupacions del gràfic han de coincidir.');
  return { days: days.length, before: old, after: updated };
}

const version = new DatabaseSync(':memory:');
const sqlite = version.prepare('SELECT sqlite_version() AS version').get().version;
version.close();
const results = { repetitions, node: process.version, sqlite,
  stamps: [100, 1_000, 10_000, 100_000].map(passport),
  expeditions: [1_000, 10_000].map(expeditions), terrain: [1_000_000].map(terrain), chart: chart() };
const content = JSON.stringify(results, null, 2);
if (process.argv[2]) writeFileSync(process.argv[2], content + '\n');
process.stdout.write(content + '\n');
