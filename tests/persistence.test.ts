/// <reference types="node" />
// Prova SQLite amb fitxers temporals reals, incloses les migracions i la separació de la simulació.

import { gridDisk, latLngToCell } from 'h3-js';
import { cellsInFootprint, describeCell } from '../src/exploration/footprint';
import { explorationLevel } from '../src/services/achievements';
import type { ExplorationScope, Fix, TrackingMode } from '../src/types/exploration';
import { spatialKey, tilesInBounds } from '../src/utils/spatialTiles';

// Només se substitueix el pont natiu. Una segona connexió pot reobrir el fitxer SQLite i comprovar què s'ha desat.
jest.doMock('expo-sqlite', () => {
  const node = require('node:process') as typeof import('node:process');
  const sqlite = node.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
  const fs = node.getBuiltinModule('node:fs') as typeof import('node:fs');
  const os = node.getBuiltinModule('node:os') as typeof import('node:os');
  const path = node.getBuiltinModule('node:path') as typeof import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-sqlite-'));
  const names = new Set<string>();
  const handles: import('node:sqlite').DatabaseSync[] = [];
  const file = (name: string) => path.join(dir, name);
  const open = (name: string) => {
    names.add(name);
    const handle = new sqlite.DatabaseSync(file(name));
    handles.push(handle);
    return handle;
  };
  type MockArgs = import('node:sqlite').SQLInputValue[];
  function adapter(handle: import('node:sqlite').DatabaseSync) {
    return {
      execAsync: async (sql: string) => handle.exec(sql),
      runAsync: async (sql: string, ...args: MockArgs) => {
        const result = handle.prepare(sql).run(...args);
        return { ...result, lastInsertRowId: Number(result.lastInsertRowid) };
      },
      getFirstAsync: async (sql: string, ...args: MockArgs) => handle.prepare(sql).get(...args) ?? null,
      getAllAsync: async (sql: string, ...args: MockArgs) => handle.prepare(sql).all(...args),
      closeAsync: async () => handle.close(),
    };
  }
  return {
    openDatabaseAsync: async (name: string) => adapter(open(name)),
    openFixture: open,
    cleanFixture: () => {
      for (const handle of handles) {
        try { handle.close(); } catch { /* La connexió ja era tancada. */ }
      }
      for (const name of names) {
        for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file(name + suffix), { force: true });
      }
      fs.rmdirSync(dir);
    },
  };
});

const { activeTrip, beginForegroundSegment, createTrip, eraseProgress, finishTrip, getFogTileCells, getUnlockedBadges,
  pauseTrip, recordFixes: recordGpsFixes, resumeTrip } =
  require('../src/database/explorationRepository') as typeof import('../src/database/explorationRepository');
const atlas = require('../src/database/atlasRepository') as typeof import('../src/database/atlasRepository');
const getStats = (scope: ExplorationScope = 'real') => atlas.getProgressStats(scope);
const recordFixes = (fixes: Fix[], mode: TrackingMode, id?: number, scope?: ExplorationScope) =>
  recordGpsFixes(fixes, mode, id, scope, 40);

const fixture = jest.requireMock('expo-sqlite') as {
  openFixture: (name: string) => import('node:sqlite').DatabaseSync;
  cleanFixture: () => void;
};
const position = { latitude: 28.12611, longitude: -15.43675, accuracy: 5 };
const cell = describeCell(latLngToCell(position.latitude, position.longitude, 11));
const names = { real: 'terra-uncovered.db', simulation: 'terra-uncovered-simulation.db' };

function readCell(scope: ExplorationScope = 'real') {
  const db = fixture.openFixture(names[scope]);
  const value = db.prepare('SELECT first_discovered_at, last_visited_at, visits, area, tile_key FROM cells WHERE id = ?').get(cell.id);
  db.close();
  return value;
}

beforeAll(() => {
  const legacy = fixture.openFixture(names.real);
  legacy.exec(`
    CREATE TABLE cells (id TEXT PRIMARY KEY NOT NULL, latitude REAL NOT NULL, longitude REAL NOT NULL, area REAL NOT NULL);
    CREATE TABLE trips (id INTEGER PRIMARY KEY, title TEXT, started_at INTEGER NOT NULL, ended_at INTEGER, mode TEXT NOT NULL,
      meters REAL NOT NULL DEFAULT 0, new_cells INTEGER NOT NULL DEFAULT 0, last_lat REAL, last_lng REAL, last_accuracy REAL, last_time INTEGER);
    CREATE TABLE preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    PRAGMA user_version = 1;
  `);
  legacy.prepare('INSERT INTO cells VALUES(?, ?, ?, ?)').run(cell.id, cell.latitude, cell.longitude, cell.area);
  legacy.prepare('INSERT INTO preferences VALUES (?, ?)').run('language', 'es');
  legacy.prepare('INSERT INTO preferences VALUES (?, ?)').run('background', 'true');
  legacy.close();
});

afterEach(async () => {
  for (const scope of ['real', 'simulation'] as const) {
    const trip = await activeTrip(scope);
    if (trip) await finishTrip(trip.id, scope);
    await eraseProgress(scope);
  }
});

afterAll(() => fixture.cleanFixture());

test('migrates legacy cells without replacing their areas or inventing dates', async () => {
  expect(await getStats()).toMatchObject({ cells: 1, area: cell.area });
  expect(readCell()).toMatchObject({ first_discovered_at: null, last_visited_at: null, visits: 1, area: cell.area });
  const tile = tilesInBounds({ north: cell.latitude, south: cell.latitude, west: cell.longitude, east: cell.longitude }, 14)[0];
  expect((await getFogTileCells(tile, 'real')).ids).toContain(cell.id);
  const migrated = fixture.openFixture(names.real);
  expect(migrated.prepare("SELECT value FROM preferences WHERE key = 'trackingProfile'").get()?.value).toBe('background');
  expect(migrated.prepare('SELECT unlocked_at FROM achievements WHERE id = ?').get('firstTitle')?.unlocked_at).toBeNull();
  migrated.close();
});

test('persists first and latest visit and counts a return, while duplicates and stationary fixes do not add entries', async () => {
  const id = await createTrip('foreground');
  const first: Fix = { ...position, timestamp: (await activeTrip())!.startedAt + 1 };
  const [a, b] = await Promise.all([recordFixes([first], 'foreground', id), recordFixes([first], 'foreground', id)]);
  expect(a?.newCells).toContain(cell.id);
  expect(b).toBeNull();
  const count = (await getStats()).cells;
  const jitter = { ...first, longitude: first.longitude + 0.00002, timestamp: first.timestamp + 2_000 };
  expect((await recordFixes([jitter], 'foreground', id))?.newCells).toEqual([]);
  expect((await getStats()).cells).toBe(count);
  expect(readCell()).toMatchObject({ first_discovered_at: first.timestamp, last_visited_at: jitter.timestamp, visits: 1 });

  const elsewhere = { ...first, longitude: first.longitude + 0.003, timestamp: first.timestamp + 12_000 };
  const back = { ...first, timestamp: first.timestamp + 24_000 };
  expect((await recordFixes([back, elsewhere], 'foreground', id))?.newCells).not.toContain(cell.id);
  await finishTrip(id);
  expect(readCell()).toMatchObject({ first_discovered_at: first.timestamp, last_visited_at: back.timestamp, visits: 2 });
  expect(await activeTrip()).toBeNull();
  expect((await getStats()).trips).toBe(1);
});

test('isolates simulated data, and erases only the explicitly selected progress', async () => {
  const real = await createTrip('foreground');
  const simulated = await createTrip('foreground', 'simulation');
  const observed: Fix = { ...position, timestamp: Date.now() + 1 };
  await recordFixes([observed], 'foreground', simulated, 'simulation');
  expect((await getStats()).cells).toBe(0);
  expect((await getStats('simulation')).cells).toBeGreaterThan(1);
  expect(await eraseProgress('simulation')).toBe(false);
  await recordFixes([observed], 'foreground', real);
  await finishTrip(simulated, 'simulation');
  expect(await eraseProgress('simulation')).toBe(true);
  expect((await getStats('simulation')).cells).toBe(0);
  expect(readCell()?.visits).toBe(1);
  await finishTrip(real);
  expect(await eraseProgress('real')).toBe(true);
  expect((await getStats()).cells).toBe(0);
  const reopened = fixture.openFixture(names.real);
  expect(reopened.prepare("SELECT value FROM preferences WHERE key = 'language'").get()?.value).toBe('es');
  reopened.close();
});

test('finds centres across the antimeridian that can cut a tile near the Mercator limit', async () => {
  const point = { latitude: 85.05, longitude: 179.99995, accuracy: 3 };
  const trip = await createTrip('foreground');
  await recordFixes([{ ...point, timestamp: (await activeTrip())!.startedAt + 1 }], 'foreground', trip);
  const [tile] = tilesInBounds({ north: point.latitude, south: point.latitude, west: point.longitude, east: point.longitude }, 15);
  const result = await getFogTileCells(tile, 'real');
  const across = cellsInFootprint(point, 40).filter((id) => describeCell(id).longitude < 0);
  expect(across.length).toBeGreaterThan(0);
  expect(result.ids).toEqual(expect.arrayContaining(across));
});

test('bounds the rendering query for a dense region without dropping saved cells', async () => {
  await getStats();
  const ids = gridDisk(cell.id, 40);
  const file = fixture.openFixture(names.real);
  const insert = file.prepare(`
    INSERT INTO cells (id, latitude, longitude, area, tile_key, first_discovered_at, last_visited_at)
    VALUES (?, ?, ?, ?, ?, 1, 1)
  `);
  file.exec('BEGIN IMMEDIATE');
  for (const id of ids) {
    const item = describeCell(id);
    insert.run(id, item.latitude, item.longitude, item.area, spatialKey(item));
  }
  file.exec('COMMIT');
  file.close();
  const [tile] = tilesInBounds({ north: position.latitude, south: position.latitude, west: position.longitude, east: position.longitude }, 2);
  expect((await getFogTileCells(tile, 'real')).overflow).toBe(true);
  const overview = await getFogTileCells(tile, 'real', true);
  expect(overview.ids.length).toBeLessThan(ids.length);
  expect(overview.ids.every((id) => ids.includes(id))).toBe(true);
  expect((await getStats()).cells).toBe(ids.length);
});

test('persists pause, rejects delayed native samples and starts a separate route segment after resuming', async () => {
  const id = await createTrip('background');
  const first = { ...position, timestamp: (await activeTrip())!.recordingSince + 1 };
  await recordFixes([first], 'background');
  const before = await getStats();
  await pauseTrip(id);
  expect((await activeTrip())?.pausedAt).not.toBeNull();
  const elsewhere = { ...first, longitude: first.longitude + 0.002, timestamp: first.timestamp + 2 };
  await expect(recordFixes([elsewhere], 'background')).resolves.toBeNull();
  expect(await getStats()).toEqual(before);

  await resumeTrip(id, 'battery');
  const resumed = (await activeTrip())!;
  expect(resumed).toMatchObject({ id, profile: 'battery', mode: 'background', pausedAt: null });
  await expect(recordFixes([first], 'background')).resolves.toBeNull();
  const resumedFix = { ...elsewhere, timestamp: resumed.recordingSince + 1 };
  const movingFix = { ...resumedFix, longitude: resumedFix.longitude + 0.0003, timestamp: resumedFix.timestamp + 28_000 };
  await recordFixes([movingFix, resumedFix, resumedFix], 'background');

  const reopened = fixture.openFixture(names.real);
  const saved = reopened.prepare('SELECT timestamp, segment FROM route_points WHERE trip_id = ? ORDER BY timestamp').all(id);
  reopened.close();
  expect(saved).toEqual([
    { timestamp: first.timestamp, segment: 0 }, { timestamp: resumedFix.timestamp, segment: 1 },
    { timestamp: movingFix.timestamp, segment: 1 },
  ]);
  expect((await getStats()).meters).toBeGreaterThan(20);
  expect((await getStats()).meters).toBeLessThan(40);
  expect(await getUnlockedBadges('real')).toContain('firstTitle');
});

test('erases a running session, raw routes, markers, achievements and preferences in the personal-data reset', async () => {
  const id = await createTrip('background');
  const first = { ...position, timestamp: (await activeTrip())!.recordingSince + 1 };
  await recordFixes([first], 'background');
  const db = fixture.openFixture(names.real);
  db.prepare('INSERT INTO markers (name, created_at, latitude, longitude) VALUES (?, ?, ?, ?)')
    .run('Home', first.timestamp, first.latitude, first.longitude);
  expect(await eraseProgress('real', true)).toBe(true);
  await expect(recordFixes([{ ...first, timestamp: first.timestamp + 1_000 }], 'background', id)).resolves.toBeNull();
  for (const table of ['trips', 'route_points', 'markers', 'cells', 'achievements', 'preferences']) {
    expect(db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count).toBe(0);
  }
  expect(await getStats()).toMatchObject({ cells: 0, area: 0, meters: 0, trips: 0, longest: 0 });
  db.close();
});

test('leaves a break when foreground exploration resumes after the screen was locked', async () => {
  const id = await createTrip('foreground');
  const first = { ...position, timestamp: (await activeTrip())!.recordingSince + 1 };
  await recordFixes([first], 'foreground', id);
  await beginForegroundSegment(id);
  await beginForegroundSegment(id);
  expect(await recordFixes([first], 'foreground', id)).toBeNull();
  await recordFixes([{ ...first, longitude: first.longitude + 0.0012, timestamp: first.timestamp + 10_000 }], 'foreground', id);
  expect((await getStats()).meters).toBe(0);
  const db = fixture.openFixture(names.real);
  expect(db.prepare('SELECT segment FROM route_points WHERE trip_id = ? ORDER BY timestamp').all(id)).toEqual([{ segment: 0 }, { segment: 1 }]);
  db.close();
});

test('records real daily area and a midnight split for distance and duration, with no XP for replaying the same place', async () => {
  const midnight = new Date(2026, 4, 12).getTime();
  const now = jest.spyOn(Date, 'now').mockReturnValue(midnight - 2_001);
  let id: number;
  try {
    id = await createTrip('foreground');
  } finally {
    now.mockRestore();
  }
  const position = { latitude: 40.401972, longitude: -3.685297, accuracy: 3 };
  const start = { ...position, timestamp: midnight - 2_000 };
  const end = { ...position, longitude: position.longitude + 0.0003, timestamp: midnight + 2_000 };
  await recordFixes([start, end], 'foreground', id);
  const yesterday = await atlas.getPeriodTotals('real', '2026-05-11', '2026-05-12');
  const today = await atlas.getPeriodTotals('real', '2026-05-12', '2026-05-13');
  const result = await atlas.getProgressStats('real');
  expect(result).toMatchObject({ countries: 1, cities: 1, days: 2, durationMs: 4_000 });
  expect(yesterday.durationMs).toBe(2_000);
  expect(today.meters).toBeCloseTo(yesterday.meters);
  expect(today.area + yesterday.area).toBeCloseTo(result.area);
  expect((await activeTrip())?.newArea).toBeCloseTo(result.area);
  await recordFixes([{ ...start, timestamp: midnight + 8_000 }], 'foreground', id);
  const replay = await atlas.getProgressStats('real');
  expect(replay.meters).toBeGreaterThan(result.meters);
  expect(explorationLevel(replay.area).xp).toBe(explorationLevel(result.area).xp);
  await finishTrip(id);
  const empty = await createTrip('foreground');
  await finishTrip(empty);
  expect((await atlas.getProgressStats('real')).trips).toBe(1);
});

test('supports notes, separate marker collections and persistent personal goals', async () => {
  const session = await createTrip('foreground');
  await atlas.updateTripEntry(session, '  A day in Madrid  ', '  Walked under the trees  ', 'real');
  expect(await activeTrip()).toMatchObject({ title: 'A day in Madrid', notes: 'Walked under the trees' });
  await atlas.saveMarker('real', { ...position, category: 'nature', name: 'Trail shade' });
  expect(await atlas.listMarkers('simulation')).toEqual([]);
  const [marker] = await atlas.listMarkers('real');
  expect(marker).toMatchObject({ name: 'Trail shade', category: 'nature' });
  await atlas.saveMarker('real', { ...marker, name: 'Pine grove', category: 'favorite' });
  expect(await atlas.listMarkers('real')).toEqual([expect.objectContaining({ id: marker.id, name: 'Pine grove', category: 'favorite' })]);
  await atlas.removeMarker('real', marker.id);
  expect(await atlas.listMarkers('real')).toEqual([]);
  await atlas.saveGoal('real', { period: 'day', metric: 'area', target: 10_000 });
  await atlas.saveGoal('real', { period: 'week', metric: 'meters', target: 2_000 });
  expect(await atlas.listGoals('simulation')).toEqual([]);
  expect(await atlas.listGoals('real')).toHaveLength(2);
  await atlas.removeGoal('real', 'week');
  expect(await atlas.listGoals('real')).toEqual([{ period: 'day', metric: 'area', target: 10_000 }]);
  await eraseProgress('real', true);
  expect(await atlas.listGoals('real')).toEqual([]);
});

test('clearing exploration keeps personal markers and goals until the full privacy reset', async () => {
  await atlas.saveMarker('real', { ...position, name: 'Retained bookmark', category: 'home' });
  await atlas.saveGoal('real', { period: 'day', metric: 'meters', target: 500 });
  expect(await eraseProgress('real')).toBe(true);
  expect(await atlas.listMarkers('real')).toHaveLength(1);
  expect(await atlas.listGoals('real')).toHaveLength(1);
  expect(await eraseProgress('real', true)).toBe(true);
  expect(await atlas.listMarkers('real')).toEqual([]);
  expect(await atlas.listGoals('real')).toEqual([]);
});

test('writes the production 10 km disk in SQLite without duplicating it on replay', async () => {
  const id = await createTrip('foreground');
  const first = { ...position, timestamp: (await activeTrip())!.startedAt + 1 };
  const result = await recordGpsFixes([first], 'foreground', id);
  const stats = await getStats();
  expect(stats.cells).toBeGreaterThan(100_000);
  expect(result?.newCells).toHaveLength(stats.cells);
  expect(stats.area).toBeGreaterThan(310_000_000);
  expect(stats.area).toBeLessThan(320_000_000);
  await recordGpsFixes([{ ...first, timestamp: first.timestamp + 1_000 }], 'foreground', id);
  expect((await getStats()).area).toBe(stats.area);
  expect(readCell()?.visits).toBe(1);
}, 25_000);

test('backfills dated discoveries and stored segments from the previous production schema', async () => {
  const name = 'legacy-v3.sqlite';
  const earlier = fixture.openFixture(name);
  const timestamp = new Date(2026, 5, 1, 12).getTime();
  earlier.exec(`
    CREATE TABLE trips (id INTEGER PRIMARY KEY, started_at INTEGER, last_time INTEGER, ended_at INTEGER,
      last_lat REAL, last_lng REAL, new_cells INTEGER, meters REAL);
    CREATE TABLE route_points (trip_id INTEGER, timestamp INTEGER, latitude REAL, longitude REAL, segment INTEGER,
      PRIMARY KEY (trip_id, timestamp));
    CREATE TABLE cells (id TEXT PRIMARY KEY NOT NULL, area REAL, first_discovered_at INTEGER);
    CREATE TABLE markers (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE statistics (id INTEGER PRIMARY KEY, cells INTEGER, area REAL, meters REAL, trips INTEGER, longest REAL);
    CREATE TABLE achievements (id TEXT PRIMARY KEY, unlocked_at INTEGER);
    CREATE TRIGGER count_trip_progress AFTER UPDATE OF meters ON trips BEGIN SELECT 1; END;
    INSERT INTO statistics VALUES (1, 2, 13000, 12, 1, 12);
    INSERT INTO markers VALUES (1, 'Lookout');
    INSERT INTO cells VALUES ('unknown', 10000, NULL);
    PRAGMA user_version = 3;
  `);
  earlier.prepare('INSERT INTO trips VALUES (1, ?, ?, ?, 40.402, -3.685297, 2, 12)')
    .run(timestamp, timestamp + 4_000, timestamp + 5_000);
  earlier.prepare("INSERT INTO cells VALUES ('known', 3000, ?)").run(timestamp);
  const point = earlier.prepare('INSERT INTO route_points VALUES (1, ?, ?, -3.685297, ?)');
  point.run(timestamp, 40.401972, 0);
  point.run(timestamp + 4_000, 40.402, 0);
  earlier.close();

  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const db = await openDatabaseAsync(name);
  await migrate(db);
  expect(await db.getFirstAsync('SELECT duration_ms, new_area, area_cells FROM trips')).toEqual({ duration_ms: 4_000, new_area: 3_000, area_cells: 1 });
  expect(await db.getFirstAsync('SELECT area, observed FROM daily_exploration')).toEqual({ area: 3_000, observed: 1 });
  expect(await db.getFirstAsync("SELECT name_es FROM visited_places WHERE kind = 'city'")).toEqual({ name_es: 'Madrid' });
  expect(await db.getFirstAsync('SELECT category FROM markers')).toEqual({ category: 'other' });
  expect(await db.getFirstAsync('SELECT area FROM statistics')).toEqual({ area: 13_000 });
  await db.closeAsync();
});
