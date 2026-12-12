/// <reference types="node" />
// Prova SQLite amb fitxers temporals reals, incloses les migracions i la separació de la simulació.

import { gridDisk, latLngToCell } from 'h3-js';
import { directoryPickerCancelled } from '../src/database/failures';
import { readCellsForTile, readStrokePages } from '../src/database/fogCells';
import { simulatedRoute } from '../src/development/simulationRoute';
import { H3_RESOLUTION } from '../src/exploration/config';
import { describeCell } from '../src/exploration/footprint';
import { destination } from '../src/exploration/sphere';
import { composePhysicalFog, containsTerrain } from '../src/maps/fog';
import { extendFogTile, readFogTiles } from '../src/maps/fogTiles';
import { explorationLevel } from '../src/services/achievements';
import type { ExplorationScope, Fix } from '../src/types/exploration';
import { spatialKey, tilesInBounds, type SpatialTile } from '../src/utils/spatialTiles';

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
  function adapter(handle: import('node:sqlite').DatabaseSync, databasePath: string) {
    return {
      databasePath,
      handle,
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
    openDatabaseAsync: async (name: string) => adapter(open(name), file(name)),
    backupDatabaseAsync: async ({ sourceDatabase, destDatabase }: {
      sourceDatabase: ReturnType<typeof adapter>; destDatabase: ReturnType<typeof adapter>;
    }) => sqlite.backup(sourceDatabase.handle, destDatabase.databasePath),
    openFixture: open,
    writeFixture: (name: string, bytes: Uint8Array) => { names.add(name); fs.writeFileSync(file(name), bytes); },
    readFixture: (name: string) => fs.readFileSync(file(name)),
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

jest.doMock('../src/geography/catalog', () => ({
  geographyManifest: { version: 1 }, landmarkManifest: { version: 1, equivalences: {}, packs: {} },
}));
jest.doMock('../src/geography/locate', () => ({
  locateTerritories: jest.fn(), invalidateGeographicLookup: () => undefined,
}));
jest.doMock('expo-notifications', () => ({
  AndroidImportance: { LOW: 2 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));

const { activeTrip, beginForegroundSegment, createTrip, eraseProgress, finishTrip, getFinishedTrip,
  pauseTrip, readExplorationProgress, readJournalPage, recordFixes, resumeTrip } =
  require('../src/database/explorationRepository') as typeof import('../src/database/explorationRepository');
const { database, withFreshDatabase } = require('../src/database/database') as typeof import('../src/database/database');
const { readSnapshot } = require('../src/database/transaction') as typeof import('../src/database/transaction');
const atlas = require('../src/database/atlasRepository') as typeof import('../src/database/atlasRepository');
const passport = require('../src/database/passport') as typeof import('../src/database/passport');
const getStats = async (scope: ExplorationScope = 'real') => (await readExplorationProgress(scope)).stats;

const fixture = jest.requireMock('expo-sqlite') as {
  openFixture: (name: string) => import('node:sqlite').DatabaseSync;
  cleanFixture: () => void;
};
const position = { latitude: 28.12611, longitude: -15.43675, accuracy: 5 };
const cell = describeCell(latLngToCell(position.latitude, position.longitude, 11));
const newCell = describeCell(latLngToCell(position.latitude, position.longitude, H3_RESOLUTION));
const names = { real: 'terra-uncovered.db', simulation: 'terra-uncovered-simulation.db' };

async function storedStrokes(tile: SpatialTile, before?: number) {
  const strokes = [];
  for await (const page of readStrokePages(await database(), tile, before)) strokes.push(...page);
  return strokes;
}

function readCell(scope: ExplorationScope = 'real', id = newCell.id) {
  const db = fixture.openFixture(names[scope]);
  const value = db.prepare('SELECT first_discovered_at, last_visited_at, visits, area, tile_key FROM cells WHERE id = ?').get(id);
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
  expect(readCell('real', cell.id)).toMatchObject({ first_discovered_at: null, last_visited_at: null, visits: 1, area: cell.area });
  const tile = tilesInBounds({ north: cell.latitude, south: cell.latitude, west: cell.longitude, east: cell.longitude }, 14)[0];
  expect((await readCellsForTile(await database(), tile)).ids).toContain(cell.id);
  const migrated = fixture.openFixture(names.real);
  expect(migrated.prepare("SELECT value FROM preferences WHERE key = 'trackingProfile'").get()?.value).toBe('background');
  expect(migrated.prepare('SELECT unlocked_at FROM achievements WHERE id = ?').get('firstTitle')?.unlocked_at).toBeNull();
  migrated.close();
});

test('persists first and latest visit and counts a return, while duplicates and stationary fixes do not add entries', async () => {
  const id = await createTrip('foreground');
  const first: Fix = { ...position, timestamp: (await activeTrip())!.startedAt + 1 };
  const [a, b] = await Promise.all([recordFixes([first], 'foreground', id), recordFixes([first], 'foreground', id)]);
  expect(a?.newCells).toContain(newCell.id);
  expect(b).toBeNull();
  const count = (await getStats()).cells;
  const jitter = { ...first, longitude: first.longitude + 0.00002, timestamp: first.timestamp + 2_000 };
  expect((await recordFixes([jitter], 'foreground', id))?.newCells).toEqual([]);
  expect((await getStats()).cells).toBe(count);
  expect(readCell()).toMatchObject({ first_discovered_at: first.timestamp, last_visited_at: jitter.timestamp, visits: 1 });

  const elsewhere = { ...first, longitude: first.longitude + 0.003, timestamp: first.timestamp + 12_000 };
  const back = { ...first, timestamp: first.timestamp + 24_000 };
  expect((await recordFixes([back, elsewhere], 'foreground', id))?.newCells).not.toContain(newCell.id);
  await finishTrip(id);
  expect(readCell()).toMatchObject({ first_discovered_at: first.timestamp, last_visited_at: back.timestamp, visits: 2 });
  expect(await activeTrip()).toBeNull();
  expect((await getStats()).trips).toBe(1);
});

test('reads every fog stroke once across pages when expeditions share a tile and timestamp', async () => {
  const db = await database();
  const { latitude, longitude } = position;
  const key = spatialKey(position);
  const timestamp = 5_000;
  const tile = tilesInBounds({ north: latitude, south: latitude, east: longitude, west: longitude }, 14)[0];
  const sample = fixture.openFixture(names.real);
  const insert = sample.prepare(`INSERT INTO territory_strokes VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)`);
  sample.exec('BEGIN');
  for (let tripId = 201; tripId >= 1; tripId--) insert.run(tripId, timestamp, latitude, longitude, 40, key);
  sample.exec('COMMIT');
  sample.close();

  const pages: number[][] = [];
  for await (const page of readStrokePages(db, tile, timestamp + 1)) pages.push(page.map(({ tripId }) => tripId));
  expect(pages.map(({ length }) => length)).toEqual([192, 9]);
  expect(pages.flat()).toEqual(Array.from({ length: 201 }, (_, index) => index + 1));
  expect(await storedStrokes(tile, timestamp)).toEqual([]);
});

test('loads a long stroke crossing a fog tile while skipping points outside it', async () => {
  const { latitude, longitude } = position;
  const tile = tilesInBounds({ north: latitude, south: latitude, east: longitude, west: longitude }, 14)[0];
  const end = { latitude, longitude: tile.bounds.east + 0.0023 };
  await database();
  const sample = fixture.openFixture(names.real);
  const insert = sample.prepare('INSERT INTO territory_strokes VALUES (?, 5000, ?, ?, 40, ?, ?, ?)');
  insert.run(1, end.latitude, end.longitude, null, null, spatialKey(end));
  insert.run(2, end.latitude, end.longitude, latitude, tile.bounds.east - 0.0001, spatialKey(end));
  sample.close();
  expect((await storedStrokes(tile)).map(({ tripId }) => tripId)).toEqual([2]);
});

test.each([[28.126, -15.436], [57.1, -7.5], [81.25, 179.999]])(
  'keeps a 347 m ground stroke visible across tiles after reopening at %s, %s', async (latitude, longitude) => {
    const originTile = tilesInBounds({ north: latitude, south: latitude, east: longitude, west: longitude }, 14)[0];
    const from = { latitude, longitude: originTile.bounds.east - .00003 };
    const to = destination(from, 347, Math.PI / 2);
    const arriving = tilesInBounds({ north: to.latitude, south: to.latitude, east: to.longitude, west: to.longitude }, 14)[0];
    expect(arriving.key).not.toBe(originTile.key);
    const stroke = { from, to, tripId: 21, timestamp: 5_000, radius: 40 };
    await database();
    const raw = fixture.openFixture(names.real);
    raw.prepare('INSERT INTO territory_strokes VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      stroke.tripId, stroke.timestamp, to.latitude, to.longitude, stroke.radius, from.latitude, from.longitude, spatialKey(to));
    raw.close();

    const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
    const reopened = await openDatabaseAsync(names.real, { useNewConnection: true });
    try {
      const load = { legacy: async () => ({ ids: [], overflow: false }), strokes: (tile: SpatialTile) => readStrokePages(reopened, tile) };
      const read = (tile: SpatialTile) => readFogTiles(tile, load, () => false, { splits: 0 }, new Set(), new Map());
      const both = [...await read(originTile), ...await read(arriving)];
      const fog = composePhysicalFog(both).fog.features.map(({ geometry }) => geometry.coordinates) as Parameters<typeof containsTerrain>[0];
      expect(containsTerrain(fog, from.longitude, from.latitude)).toBe(false);
      expect(containsTerrain(fog, to.longitude, to.latitude)).toBe(false);
      expect(containsTerrain(fog, from.longitude, from.latitude + .007)).toBe(true);
      const next = extendFogTile({ ...both[0], terrain: [], reveal: [], cost: 0 }, [stroke]);
      expect(containsTerrain(next.terrain, from.longitude, from.latitude)).toBe(true);
      expect(extendFogTile(next, [stroke]).reveal).toEqual([]);
    } finally { await reopened.closeAsync(); }
  });

test('restores a real SQLite snapshot twice and rolls back if the final check fails', async () => {
  const { openDatabaseAsync, backupDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { restoreSnapshot } = require('../src/database/restore') as typeof import('../src/database/restore');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const imported = await openDatabaseAsync('phase18-import.sqlite');
  const original = await openDatabaseAsync('phase18-current.sqlite');
  const recovery = await openDatabaseAsync('phase18-recovery.sqlite');
  try {
    await imported.execAsync("CREATE TABLE history(id INTEGER PRIMARY KEY, record TEXT); INSERT INTO history VALUES (3,'imported')");
    await migrate(imported, 13);
    await imported.runAsync("INSERT INTO trips(id,started_at,ended_at,mode,notes) VALUES(1,10,20,'foreground','Atlas')");
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==';
    await imported.runAsync('INSERT INTO trip_photos(trip_id,base64) VALUES(1,?)', png);
    await imported.runAsync('INSERT INTO route_points(trip_id,timestamp,latitude,longitude,accuracy,segment) VALUES(1,11,64.8,-147.7,4,0)');
    await imported.runAsync("UPDATE geography_pending SET country='USA' WHERE trip_id=1 AND timestamp=11");
    await imported.runAsync("INSERT INTO poi_evidence VALUES(1,11,10,64.8,-147.7,4,NULL,NULL,NULL,'USA')");
    await imported.runAsync("INSERT INTO personal_goals VALUES('week','area',1000)");
    await migrate(imported);
    await original.execAsync("CREATE TABLE history(id INTEGER PRIMARY KEY, record TEXT); INSERT INTO history VALUES (1,'original')");
    await backupDatabaseAsync({ sourceDatabase: original, destDatabase: recovery });
    const rollback = () => backupDatabaseAsync({ sourceDatabase: recovery, destDatabase: original });
    const bridge = jest.requireMock('expo-sqlite') as typeof import('expo-sqlite');
    const failure = jest.spyOn(bridge, 'backupDatabaseAsync').mockRejectedValueOnce(new Error('simulated transfer failure'));
    const recoverTransfer = jest.fn(rollback);
    try {
      await expect(restoreSnapshot(imported, original, async () => undefined, recoverTransfer)).rejects.toThrow('simulated transfer failure');
      expect(recoverTransfer).toHaveBeenCalledTimes(1);
    } finally { failure.mockRestore(); }
    await expect(restoreSnapshot(imported, original, async () => { throw Error('simulated check failure'); }, rollback))
      .rejects.toThrow('simulated check failure');
    expect(await original.getAllAsync('SELECT * FROM history')).toEqual([{ id: 1, record: 'original' }]);
    const verify = async () => { expect(await original.getFirstAsync('PRAGMA quick_check')).toEqual({ quick_check: 'ok' }); };
    await restoreSnapshot(imported, original, verify, rollback);
    await restoreSnapshot(imported, original, verify, rollback);
    expect(await original.getAllAsync('SELECT * FROM history')).toEqual([{ id: 3, record: 'imported' }]);
    expect(await original.getAllAsync('SELECT notes,base64 FROM trips JOIN trip_photos ON trip_id=trips.id'))
      .toEqual([{ notes: 'Atlas', base64: png }]);
    expect(await original.getAllAsync(`SELECT trip_id,timestamp,g.country AS geography,p.country AS places
      FROM geography_pending g JOIN poi_evidence p USING(trip_id,timestamp)`))
      .toEqual([{ trip_id: 1, timestamp: 11, geography: 'USA', places: 'USA' }]);
    expect(await original.getAllAsync('SELECT period,metric,target FROM personal_goals'))
      .toEqual([{ period: 'week', metric: 'area', target: 1000 }]);
  } finally {
    await Promise.all([imported.closeAsync(), original.closeAsync(), recovery.closeAsync()]);
  }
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

test('retains both countries and the earlier footprints after a simulated border crossing', async () => {
  const trip = await createTrip('foreground', 'simulation');
  const startedAt = (await activeTrip('simulation'))!.startedAt;
  const fixes = simulatedRoute(startedAt, 'border');
  const result = await recordFixes(fixes, 'foreground', trip, 'simulation');
  expect(result?.strokes.length).toBeGreaterThan(10);
  await finishTrip(trip, 'simulation');
  expect((await getStats('simulation')).countries).toBe(2);
  expect((await getStats('real')).countries).toBe(0);
  const preview = await atlas.listTripPreview(trip, 'simulation');
  // La mostra pot superar el pressupost base per conservar els extrems dels trams.
  const segments = new Set((await atlas.listTripRoute(trip, 'simulation')).map(({ segment }) => segment));
  expect(preview.length).toBeLessThanOrEqual(49 + 2 * Math.max(0, segments.size - 1));
  expect(preview[0].timestamp).toBe(fixes[0].timestamp);
  expect(preview[preview.length - 1].timestamp).toBe(result?.strokes.at(-1)?.timestamp);
  const file = fixture.openFixture(names.simulation);
  expect(file.prepare('SELECT COUNT(*) AS count FROM route_points WHERE discovery_radius = 40').get()?.count)
    .toBe(result?.strokes.length);
  file.close();
});

test('samples the same ordered points and preserves GPS gaps in a long preview', async () => {
  const trip = await createTrip('foreground', 'simulation');
  const db = await database('simulation');
  await db.runAsync(`WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<107)
    INSERT INTO route_points(trip_id,timestamp,latitude,longitude,accuracy,segment)
    SELECT ?,i,28,-15,5,CASE WHEN i<50 THEN 0 ELSE 1 END FROM seq`, trip);
  expect((await atlas.listTripPreview(trip, 'simulation', 4)).map(({ timestamp, segment }) => [timestamp, segment]))
    .toEqual([[1, 0], [28, 0], [49, 0], [50, 1], [55, 1], [82, 1], [107, 1]]);
  expect(await atlas.listTripPreview(trip + 1, 'simulation')).toEqual([]);
});

test('keeps short route segments and both endpoints in sampled diary previews', async () => {
  const trip = await createTrip('foreground', 'simulation');
  const db = await database('simulation');
  const start = (await activeTrip('simulation'))!.startedAt;
  for (let i = 0; i < 12; i++) {
    await db.runAsync('INSERT INTO route_points (trip_id,timestamp,latitude,longitude,accuracy,segment) VALUES (?,?,?,?,?,?)',
      trip, start + i * 1000, position.latitude, position.longitude, 5, i < 4 ? 0 : i < 6 ? 1 : 2);
  }
  const points = await atlas.listTripPreview(trip, 'simulation', 2);
  expect(points.map(({ timestamp }) => (timestamp - start) / 1000)).toEqual([0, 3, 4, 5, 6, 11]);
  expect(points.map(({ segment }) => segment)).toEqual([0, 0, 1, 1, 2, 2]);
  await expect(atlas.listTripPreview(trip, 'simulation', 0)).rejects.toThrow('Invalid route sample size.');
  await finishTrip(trip, 'simulation');
});

test('keeps isolated fixes across thousands of segments and streams every original point', async () => {
  const trip = await createTrip('foreground', 'simulation');
  const db = await database('simulation');
  const start = (await activeTrip('simulation'))!.startedAt;
  await db.runAsync(`WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<2300)
    INSERT INTO route_points(trip_id,timestamp,latitude,longitude,accuracy,segment)
    SELECT ?,?+i*10,28,-15,5,i FROM seq`, trip, start);
  const preview = await atlas.listTripPreview(trip, 'simulation', 48);
  expect(preview).toHaveLength(2300);
  const pages: number[][] = [];
  await atlas.readTripRoutePages(trip, 'simulation', async (points) => { pages.push(points.map(({ segment }) => segment)); });
  expect(pages.map((page) => page.length)).toEqual([1024, 1024, 252]);
  expect(pages.flat()).toEqual(preview.map(({ segment }) => segment));
});

test('paginates the journal without duplicating entries when a later trip is inserted', async () => {
  const scope = 'simulation';
  const db = await database(scope);
  await db.runAsync(`WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<50)
    INSERT INTO trips(id,started_at,ended_at,mode) SELECT i,?1+i,?1+i+1,'foreground' FROM seq`, 1_790_000_000_000);
  const first = await readJournalPage(scope, '');
  expect(first.trips.map(({ id }) => id)).toEqual(Array.from({ length: 24 }, (_, i) => 50 - i));
  await db.runAsync("INSERT INTO trips(id,started_at,ended_at,mode) VALUES(51,1790000000051,1790000000052,'foreground')");
  const second = await readJournalPage(scope, '', undefined, first.trips.at(-1));
  const third = await readJournalPage(scope, '', undefined, second.trips.at(-1));
  expect([...first.trips, ...second.trips, ...third.trips].map(({ id }) => id)).toEqual(Array.from({ length: 50 }, (_, i) => 50 - i));
  expect(third.hasNext).toBe(false);
});

test('finds persisted footprints across the antimeridian near the Mercator limit', async () => {
  const point = { latitude: 85.05, longitude: 179.99995, accuracy: 3 };
  const trip = await createTrip('foreground');
  await recordFixes([{ ...point, timestamp: (await activeTrip())!.startedAt + 1 }], 'foreground', trip);
  const [tile] = tilesInBounds({ north: point.latitude, south: point.latitude, west: -179.99995, east: -179.99995 }, 15);
  expect(await storedStrokes(tile)).toEqual([expect.objectContaining({ radius: 40, from: null,
    to: { latitude: point.latitude, longitude: point.longitude } })]);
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
  const db = await database();
  expect((await readCellsForTile(db, tile)).overflow).toBe(true);
  const limited = await readCellsForTile(db, tile, 300);
  expect(limited.ids).toHaveLength(301);
  expect(limited.ids.every((id) => ids.includes(id))).toBe(true);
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
  expect((await readExplorationProgress('real')).unlockedBadges).toContain('firstTitle');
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

test('records welcome preferences together and never treats existing cells as a first discovery', async () => {
  const { getPreferences, saveWelcome } = require('../src/database/preferences') as typeof import('../src/database/preferences');
  await eraseProgress('real', true);
  await saveWelcome();
  expect(await getPreferences()).toMatchObject({ welcomed: 'true', firstTracePending: 'true' });
  const id = await createTrip('foreground');
  await recordFixes([{ ...position, timestamp: (await activeTrip())!.recordingSince + 1 }], 'foreground', id);
  const cells = (await getStats()).cells;
  expect(cells).toBeGreaterThan(0);
  await saveWelcome();
  expect(await getPreferences()).toMatchObject({ welcomed: 'true', firstTracePending: 'false' });
  expect((await getStats()).cells).toBe(cells);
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
  const result = await getStats();
  expect(result).toMatchObject({ countries: 1, cities: 1, days: 2, durationMs: 4_000 });
  expect(yesterday.durationMs).toBe(2_000);
  expect(today.meters).toBeCloseTo(yesterday.meters);
  expect(today.area + yesterday.area).toBeCloseTo(result.area);
  expect((await activeTrip())?.newArea).toBeCloseTo(result.area);
  await recordFixes([{ ...start, timestamp: midnight + 8_000 }], 'foreground', id);
  const replay = await getStats();
  expect(replay.meters).toBeGreaterThan(result.meters);
  expect(explorationLevel(replay.area).xp).toBe(explorationLevel(result.area).xp);
  await finishTrip(id);
  const empty = await createTrip('foreground');
  await finishTrip(empty);
  expect((await getStats()).trips).toBe(1);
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

test('lists markers around a wrapped viewport without recording discoveries or reading simulation markers', async () => {
  const point = { latitude: 2, category: 'viewpoint' as const };
  try {
    await atlas.saveMarker('real', { ...point, longitude: 179.85, name: 'East' });
    await atlas.saveMarker('real', { ...point, longitude: -179.9, name: 'West' });
    await atlas.saveMarker('real', { ...point, longitude: 0, name: 'Distant' });
    await atlas.saveMarker('simulation', { ...point, longitude: 179.85, name: 'Simulation' });
    const window = { west: 179.7, east: 180.3, south: 1, north: 3 };
    const visible = await atlas.listMarkers('real', window);
    expect(visible.map(({ name }) => name).sort()).toEqual(['East', 'West']);
    expect(await atlas.getMarker('real', visible[0].id)).toEqual(visible[0]);
    expect(await atlas.listMarkers('real', { ...window, west: -180, east: 180 })).toHaveLength(3);
    expect((await getStats()).cells).toBe(0);
  } finally {
    await eraseProgress('real', true);
    await eraseProgress('simulation', true);
  }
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

test('stores the 40 m footprint across connections and grants no more area for an identical replay', async () => {
  const id = await createTrip('foreground');
  const first = { ...position, timestamp: (await activeTrip())!.startedAt + 1 };
  const result = await recordFixes([first], 'foreground', id);
  const stats = await getStats();
  expect(stats.cells).toBeGreaterThan(65);
  expect(result?.newCells).toHaveLength(stats.cells);
  expect(stats.area).toBeGreaterThan(3_200);
  expect(stats.area).toBeLessThan(Math.PI * 40 ** 2);
  await recordFixes([{ ...first, timestamp: first.timestamp + 1_000 }], 'foreground', id);
  expect((await getStats()).area).toBe(stats.area);
  expect(readCell()?.visits).toBe(1);
  const file = fixture.openFixture(names.real);
  expect(file.prepare('SELECT discovery_radius, origin_lat FROM route_points').all()).toEqual([{ discovery_radius: 40, origin_lat: null }]);
  file.close();
});

test('does not award the fine cells already covered by historical H3 data', async () => {
  const file = fixture.openFixture(names.real);
  const insert = file.prepare('INSERT INTO cells (id, latitude, longitude, area, tile_key) VALUES (?, ?, ?, ?, ?)');
  for (const id of gridDisk(cell.id, 3)) {
    const historic = describeCell(id);
    insert.run(id, historic.latitude, historic.longitude, historic.area, spatialKey(historic));
  }
  file.close();
  const before = await getStats();
  const id = await createTrip('foreground');
  const first = { ...position, timestamp: (await activeTrip())!.startedAt + 1 };
  const result = await recordFixes([first], 'foreground', id);
  expect(result?.newCells).toEqual([]);
  expect(result?.strokes).toHaveLength(1);
  expect((await getStats()).area).toBe(before.area);
});

test('backfills dated discoveries and stored segments from the previous production schema', async () => {
  const name = 'legacy-v3.sqlite';
  const earlier = fixture.openFixture(name);
  const timestamp = new Date(2026, 5, 1, 12).getTime();
  earlier.exec(`
    CREATE TABLE preferences (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE trips (id INTEGER PRIMARY KEY, started_at INTEGER, last_time INTEGER, ended_at INTEGER,
      last_lat REAL, last_lng REAL, new_cells INTEGER, meters REAL,
      anchor_lat REAL, anchor_lng REAL, anchor_accuracy REAL, footprint TEXT, segment INTEGER, paused_at INTEGER);
    CREATE TABLE route_points (trip_id INTEGER, timestamp INTEGER, latitude REAL, longitude REAL, segment INTEGER, accuracy REAL,
      PRIMARY KEY (trip_id, timestamp));
    CREATE TABLE cells (id TEXT PRIMARY KEY NOT NULL, area REAL, first_discovered_at INTEGER, tile_key TEXT);
    CREATE TABLE markers (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE statistics (id INTEGER PRIMARY KEY, cells INTEGER, area REAL, meters REAL, trips INTEGER, longest REAL);
    CREATE TABLE achievements (id TEXT PRIMARY KEY, unlocked_at INTEGER);
    CREATE TRIGGER count_trip_progress AFTER UPDATE OF meters ON trips BEGIN SELECT 1; END;
    INSERT INTO statistics VALUES (1, 2, 13000, 12, 1, 12);
    INSERT INTO markers VALUES (1, 'Lookout');
    INSERT INTO cells (id, area, first_discovered_at) VALUES ('unknown', 10000, NULL);
    PRAGMA user_version = 3;
  `);
  earlier.prepare('INSERT INTO trips (id, started_at, last_time, ended_at, last_lat, last_lng, new_cells, meters) VALUES (1, ?, ?, ?, 40.402, -3.685297, 2, 12)')
    .run(timestamp, timestamp + 4_000, timestamp + 5_000);
  earlier.prepare("INSERT INTO cells (id, area, first_discovered_at) VALUES ('known', 3000, ?)").run(timestamp);
  const point = earlier.prepare('INSERT INTO route_points VALUES (1, ?, ?, -3.685297, ?, 5)');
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
  expect(await db.getFirstAsync("SELECT COUNT(*) AS count FROM place_visits WHERE kind = 'region'")).toEqual({ count: 1 });
  expect(await db.getFirstAsync('SELECT category FROM markers')).toEqual({ category: 'other' });
  expect(await db.getFirstAsync('SELECT area FROM statistics')).toEqual({ area: 13_000 });
  await db.closeAsync();
});

test('keeps its passport history, earned XP and fog after an expedition and its photos are deleted', async () => {
  const now = new Date(2026, 10, 25, 12).getTime();
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
  try {
    const id = await createTrip('foreground');
    const madrid = { latitude: 40.401972, longitude: -3.685297, accuracy: 4, timestamp: now + 1 };
    expect(await passport.listPassport('real')).toEqual([]);
    expect(await recordFixes([{ ...madrid, accuracy: 300 }], 'foreground', id)).toBeNull();
    expect(await passport.listPassport('real')).toEqual([]);
    const record = await recordFixes([madrid], 'foreground', id);
    expect(record?.strokes).toHaveLength(1);
    const nextDay = { ...madrid, timestamp: now + 86_400_001 };
    await recordFixes([nextDay], 'foreground', id);
    clock.mockReturnValue(nextDay.timestamp + 1);
    await finishTrip(id);
    expect(await passport.listPassport('simulation')).toEqual([]);
    const stamp = (await passport.listPassport('real')).find(({ id }) => id === 'ESP')!;
    expect(stamp.first).toBe(madrid.timestamp);
    expect((await readJournalPage('real', 'ESP')).trips.map(({ id }) => id)).toEqual([id]);
    expect(await passport.listPlaceVisits('real', stamp, 10)).toHaveLength(2);
    const stats = await getStats();
    const coverage = await passport.getPlaceCoverage('real', stamp, () => true);
    expect(coverage?.area).toBeCloseTo(stats.area);
    expect(coverage?.percent).toBeGreaterThan(0);
    const tile = tilesInBounds({ west: madrid.longitude - .001, east: madrid.longitude + .001,
      south: madrid.latitude - .001, north: madrid.latitude + .001 }, 10)[0];
    expect(await storedStrokes(tile, madrid.timestamp)).toHaveLength(0);
    expect(await storedStrokes(tile, madrid.timestamp + 1)).toHaveLength(1);
    expect(await storedStrokes(tile)).toHaveLength(2);
    const writes = await Promise.all(Array.from({ length: 5 }, () => atlas.saveTripPhoto(id, '/9j/', 'real')));
    expect(writes.map(({ changes }) => changes)).toEqual([1, 1, 1, 1, 0]);
    const photos = await atlas.listTripPhotos(id, 'real');
    expect(photos).toHaveLength(4);
    await atlas.deleteTripPhoto(id, photos[0].id, 'real');
    expect(await atlas.listTripPhotos(id, 'real')).toEqual(photos.slice(1));
    await atlas.saveGoal('real', { period: 'month', metric: 'trips', target: 3 });
    expect(await atlas.listGoals('real')).toContainEqual({ period: 'month', metric: 'trips', target: 3 });
    expect((await atlas.getPeriodTotals('real', '2026-11-01', '2026-12-01')).trips).toBe(1);
    await atlas.deleteTripEntry(id, 'real');
    expect(await atlas.listTripRoute(id, 'real')).toEqual([]);
    expect(await atlas.listTripPhotos(id, 'real')).toEqual([]);
    expect(await getStats()).toEqual(stats);
    expect(await passport.listPlaceVisits('real', stamp, 10)).toHaveLength(2);
    expect(await storedStrokes(tile)).toHaveLength(2);
    expect(await createTrip('foreground')).toBeGreaterThan(id);
  } finally {
    clock.mockRestore();
  }
});

test('records both countries on a journey without discovering the intervening territory during a GPS gap', async () => {
  const trip = await createTrip('foreground');
  const since = (await activeTrip())!.startedAt;
  const madrid = { latitude: 40.401972, longitude: -3.685297, accuracy: 5, timestamp: since + 100 };
  const paris = { latitude: 48.8566, longitude: 2.3522, accuracy: 5, timestamp: since + 20 * 60_000 };
  const result = await recordFixes([madrid, paris], 'foreground', trip);
  expect(result?.strokes.map(({ from }) => from)).toEqual([null, null]);
  expect((await passport.listPassport('real')).filter(({ kind }) => kind === 'country').map(({ id }) => id).sort())
    .toEqual(['ESP', 'FR1']);
  expect((await readJournalPage('real', 'ESP')).trips.map(({ id }) => id)).toEqual([trip]);
  expect((await readJournalPage('real', 'FR1')).trips.map(({ id }) => id)).toEqual([trip]);
  expect((await passport.listPassport('real')).filter(({ kind }) => kind === 'region')).toHaveLength(2);
  expect((await getStats()).meters).toBe(0);
});

test('keeps progress reads in one snapshot while a separate connection commits a trip', async () => {
  await withFreshDatabase(async (reader) => {
    const count = async () => (await reader.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM trips'))?.total;
    await readSnapshot(reader, async () => {
      expect(await count()).toBe(0);
      await createTrip('foreground');
      expect(await count()).toBe(0);
    });
    expect(await count()).toBe(1);
    await expect(readSnapshot(reader, async () => {
      await count();
      throw new Error('test read failure');
    })).rejects.toThrow('test read failure');
    await expect(readSnapshot(reader, count)).resolves.toBe(1);
  }, 'real');
});

test('preserves daily aggregate semantics when combining the statistics reads', async () => {
  const db = await database();
  await db.runAsync(`INSERT INTO daily_exploration (day, meters, area, duration_ms, observed) VALUES
    ('2026-11-23', 100, 0, 1000, 1),
    ('2026-11-24', 200, 0, 2000, 1),
    ('2026-11-30', 300, 0, 3000, 1),
    ('2026-12-07', 400, 0, 4000, 0)`);
  expect(await getStats()).toMatchObject({ days: 3, activeWeeks: 2, recordMeters: 400, durationMs: 10000 });
});

test('reads committed expedition state while an older map reader still holds its previous snapshot', async () => {
  const oldReader = fixture.openFixture(names.real);
  oldReader.exec('BEGIN');
  try {
    const count = () => oldReader.prepare('SELECT COUNT(*) AS total FROM trips').get()?.total;
    expect(count()).toBe(0);
    const id = await createTrip('foreground');
    expect(count()).toBe(0);
    expect(await activeTrip()).toMatchObject({ id, endedAt: null });
    expect((await readExplorationProgress('real')).trip).toMatchObject({ id, endedAt: null });
    await finishTrip(id);
    expect(await getFinishedTrip(id, 'real')).toMatchObject({ id, endedAt: expect.any(Number) });
  } finally {
    oldReader.exec('ROLLBACK');
    oldReader.close();
  }
});

test('accepts an Android-era schema and rejects other schemas, forged indexes and inconsistent totals', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { backupApplicationId, backupVersion, validateBackup } =
    require('../src/database/backupValidation') as typeof import('../src/database/backupValidation');
  const reference = await openDatabaseAsync('transfer-template.sqlite');
  const copy = await openDatabaseAsync('transfer-android-v6.sqlite');
  try {
    await migrate(reference, 6);
    await migrate(copy, 6);
    expect(await backupVersion(copy)).toBe(6);
    await copy.execAsync(`PRAGMA application_id = ${backupApplicationId};
      CREATE INDEX cells_tile_key ON cells(tile_key)`);
    await expect(validateBackup(copy, reference)).resolves.toBeUndefined();
    await copy.execAsync('PRAGMA query_only = OFF; CREATE TABLE sqliteXextra (id INTEGER)');
    await expect(validateBackup(copy, reference)).rejects.toThrow('schema mismatch');
    await copy.execAsync('PRAGMA query_only = OFF; DROP TABLE sqliteXextra; UPDATE statistics SET area = 25');
    await expect(validateBackup(copy, reference)).rejects.toThrow('Invalid backup data');
    await copy.execAsync(`PRAGMA query_only = OFF; UPDATE statistics SET area = 0;
      INSERT INTO trips (started_at, mode) VALUES (1, 'foreground');
      INSERT INTO trip_photos (trip_id, base64) VALUES (1, 'invalid!');`);
    await expect(validateBackup(copy, reference)).rejects.toThrow('Invalid backup data');
    await copy.execAsync('PRAGMA query_only = OFF; PRAGMA user_version = 999');
    await expect(backupVersion(copy)).rejects.toThrow('Unsupported Terra Uncovered');
  } finally {
    await copy.closeAsync();
    await reference.closeAsync();
  }
});

test('opens a v7 backup and migrates it without replacing progress or inventing geographic observations', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { backupVersion, validateBackup } = require('../src/database/backupValidation') as typeof import('../src/database/backupValidation');
  const old = await openDatabaseAsync('transfer-phase11.sqlite');
  const sample = await openDatabaseAsync('transfer-phase11-reference.sqlite');
  try {
    await migrate(old, 7);
    await migrate(sample, 7);
    await old.runAsync("INSERT INTO preferences VALUES ('language', 'es')");
    await old.runAsync("INSERT INTO trips (id, started_at, mode) VALUES (12, 1000, 'foreground')");
    await old.runAsync('INSERT INTO route_points (trip_id, timestamp, latitude, longitude, accuracy, segment) VALUES (12, 2000, ?, ?, 5, 0)',
      position.latitude, position.longitude);
    expect(await backupVersion(old)).toBe(7);
    await expect(validateBackup(old, sample)).resolves.toBeUndefined();
    await old.execAsync('PRAGMA query_only = OFF; PRAGMA trusted_schema = ON');
    await migrate(old, 11);
    expect(await backupVersion(old)).toBe(11);
    await migrate(old, 12);
    expect(await backupVersion(old)).toBe(12);
    expect(await old.getFirstAsync("SELECT name FROM sqlite_schema WHERE name = 'cells_overview_tile'"))
      .toEqual({ name: 'cells_overview_tile' });
    await migrate(old);
    expect(await backupVersion(old)).toBe(16);
    expect(await old.getFirstAsync("SELECT name FROM sqlite_schema WHERE name = 'unlock_lines_date'"))
      .toEqual({ name: 'unlock_lines_date' });
    expect(await old.getFirstAsync("SELECT name FROM sqlite_schema WHERE name = 'territory_strokes_date'"))
      .toEqual({ name: 'territory_strokes_date' });
    expect(await old.getAllAsync('SELECT trip_id, timestamp FROM route_points')).toEqual([{ trip_id: 12, timestamp: 2000 }]);
    expect(await old.getAllAsync('SELECT * FROM preferences')).toEqual([{ key: 'language', value: 'es' }]);
    expect(await old.getAllAsync('SELECT * FROM geography_visits')).toEqual([]);
    expect(await old.getAllAsync('SELECT * FROM geography_pending')).toEqual([]);
    expect(await old.getAllAsync('SELECT * FROM poi_visits')).toEqual([]);
    await old.runAsync('INSERT INTO geography_visits VALUES (?, 2001, 2001, 1)', 'zone:ATA:AQ-X01~');
    await migrate(sample);
    await expect(validateBackup(old, sample)).resolves.toBeUndefined();
  } finally {
    await old.closeAsync();
    await sample.closeAsync();
  }
});

test('resumes several batches of landmark evidence and saves a single visit event in SQLite', async () => {
  const territories = ['country:IRL', 'zone:IRL:SOUTH'];
  const market = { id: 'poi:Q3054294', category: 'culture', en: 'English Market', es: 'English Market',
    dwell: 180_000, elevation: null, detail: JSON.stringify({ territories }) };
  jest.requireMock('../src/geography/locate').locateTerritories.mockResolvedValue({
    status: 'confirmed', country: { country: 'IRL' }, ambiguousKinds: [],
  });
  jest.doMock('../src/landmarks/catalog', () => ({
    landmarkInfo: () => JSON.parse(market.detail),
    landmarkEvidence: async () => ({ nearby: new Map([[market.id, { place: market, approach: 'inside', meters: 0 }]]), detailed: true }),
  }));
  const { landmarkVisits, resolveLandmarkSamples, recentLandmarkEvents, markLandmarkEventSeen } =
    require('../src/database/landmarkVisits') as typeof import('../src/database/landmarkVisits');
  const id = await createTrip('background');
  const start = (await activeTrip())!.startedAt + 1;
  const fix = { latitude: 51.898, longitude: -8.474, speed: 0, accuracy: 5 };
  for (let index = 0; index <= 18; index++) {
    await recordFixes([{ ...fix, timestamp: start + 10_000 * index }], 'background', id, 'real', true);
  }
  await resolveLandmarkSamples();
  expect((await landmarkVisits([market.id], 'real')).size).toBe(0);
  expect(await (await database()).getFirstAsync('SELECT COUNT(*) AS count FROM poi_evidence')).toEqual({ count: 3 });
  await resolveLandmarkSamples({ drain: true });
  expect((await landmarkVisits([market.id], 'real')).get(market.id)).toMatchObject({
    dwell: 180_000, visits: 1, first_at: start + 180_000, territories: JSON.stringify(territories),
  });
  const reopened = fixture.openFixture(names.real);
  expect(reopened.prepare('SELECT COUNT(*) AS count FROM poi_events').get()?.count).toBe(1);
  expect(reopened.prepare('SELECT COUNT(*) AS count FROM poi_evidence').get()?.count).toBe(0);
  reopened.close();
  expect((await landmarkVisits([market.id], 'simulation')).size).toBe(0);
  expect((await recentLandmarkEvents('real'))[0].shown).toBe(0);
  await markLandmarkEventSeen(market.id);
  expect((await recentLandmarkEvents('real'))[0].shown).toBe(1);

  // El paquet arriba quan ja coneixem una visita posterior. L'expedició antiga conserva la seva data.
  const db = await database();
  const earlyStart = start - 3_600_000;
  const earlier = await db.runAsync(`INSERT INTO trips(started_at,ended_at,mode,recording_since,profile)
    VALUES(?,?,'background',?,'background')`, earlyStart, earlyStart + 180_000, earlyStart);
  for (let index = 0; index <= 18; index++) {
    await db.runAsync(`INSERT INTO poi_evidence VALUES(?,?,?,?,?,?,0,NULL,NULL,'IRL')`,
      earlier.lastInsertRowId, earlyStart + index * 10_000, earlyStart, fix.latitude, fix.longitude, fix.accuracy);
  }
  await Promise.all([resolveLandmarkSamples({ country: 'IRL', drain: true }), resolveLandmarkSamples({ country: 'IRL', drain: true })]);
  expect((await landmarkVisits([market.id], 'real')).get(market.id)).toMatchObject({
    dwell: 360_000, visits: 2, first_at: earlyStart + 180_000, last_at: start + 180_000,
  });
  expect(await recentLandmarkEvents('real')).toEqual([expect.objectContaining({ place: market.id, shown: 1, discovered_at: earlyStart + 180_000 })]);
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM poi_evidence')).toEqual({ count: 0 });
});

test('drains multiple pages of pending territorial lookups after the catalog becomes available', async () => {
  const lookup = jest.requireMock('../src/geography/locate').locateTerritories;
  const country = { country: 'ESP', id: 'country:ESP' };
  const result = { timestamp: 1, territories: [], ambiguousKinds: [] };
  lookup.mockResolvedValue({ ...result, status: 'unavailable' });
  const { resolveNewTerritories } = require('../src/database/territoryQueue') as typeof import('../src/database/territoryQueue');
  const trip = await createTrip('foreground');
  const start = (await activeTrip())!.startedAt + 1;
  for (let index = 0; index < 25; index++) {
    const timestamp = start + index * 60_000;
    await recordFixes([{ ...position, latitude: position.latitude + index * .001, timestamp }], 'foreground', trip);
  }
  const db = await database();
  const remaining = () => db.getFirstAsync('SELECT COUNT(*) AS count FROM geography_pending');
  await resolveNewTerritories();
  expect(await remaining()).toEqual({ count: 25 });
  lookup.mockResolvedValue({ ...result, status: 'confirmed', country });
  await Promise.all([resolveNewTerritories({ drain: true }), resolveNewTerritories()]);
  expect(await remaining()).toEqual({ count: 0 });
  expect(await db.getAllAsync('SELECT territory_id, first_seen_at, last_seen_at FROM geography_visits')).toEqual([
    { territory_id: country.id, first_seen_at: start, last_seen_at: start + 24 * 60_000 },
  ]);
});

test('keeps GPS progress when a territorial pack is missing and replays the same pending route only once', async () => {
  const base = { status: 'unavailable', timestamp: 1, territories: [], ambiguousKinds: [] };
  const country = { country: 'ESP', id: 'country:ESP' };
  const region = { country: 'ESP', id: 'region:ESP:CT' };
  const lookup = jest.requireMock('../src/geography/locate').locateTerritories.mockResolvedValue(base);
  const { replayCountry, resolveNewTerritories, pendingCatalogs } = require('../src/database/territoryQueue') as typeof import('../src/database/territoryQueue');
  const trip = await createTrip('foreground');
  const timestamp = (await activeTrip())!.startedAt + 1;
  await recordFixes([{ ...position, timestamp }], 'foreground', trip);
  const db = await database();
  await resolveNewTerritories();
  expect(await db.getAllAsync('SELECT country FROM geography_pending')).toEqual([{ country: null }]);
  expect((await getStats()).cells).toBeGreaterThan(0);

  lookup.mockResolvedValue({ ...base, status: 'missing-detail', country });
  await resolveNewTerritories();
  expect(await pendingCatalogs()).toEqual([{ country: 'ESP', points: 1 }]);
  lookup.mockResolvedValue({ ...base, status: 'confirmed', country, territories: [region] });
  await replayCountry('ESP');
  await replayCountry('ESP');
  expect(await pendingCatalogs()).toEqual([]);
  expect(await db.getAllAsync('SELECT territory_id, first_seen_at FROM geography_visits ORDER BY territory_id')).toEqual([
    { territory_id: country.id, first_seen_at: timestamp }, { territory_id: region.id, first_seen_at: timestamp },
  ]);
});

test('preserves the itinerary from Ireland to the USA while US territory evidence waits for its catalog', async () => {
  const { replayCountry, resolveNewTerritories, pendingCatalogs } = jest.requireActual<typeof import('../src/database/territoryQueue')>('../src/database/territoryQueue');
  const lookup = jest.requireMock('../src/geography/locate').locateTerritories;
  const found = { ambiguousKinds: [], territories: [] };
  const home = { id: 'country:IRL', country: 'IRL' };
  const destination = { id: 'country:USA', country: 'USA' };
  const trip = await createTrip('foreground');
  const start = (await activeTrip())!.startedAt;
  const first = { latitude: 51.898, longitude: -8.473, accuracy: 5, timestamp: start + 10 };
  const second = { latitude: 37.775, longitude: -122.419, accuracy: 5, timestamp: start + 11 * 3_600_000 };
  lookup.mockImplementation(async ({ longitude }: { longitude: number }) => longitude > -10
    ? { ...found, status: 'confirmed', country: home, territories: [{ id: 'region:IRL:CORK' }] }
    : { ...found, status: 'missing-detail', country: destination });
  try {
    await recordFixes([first, { ...first, latitude: 51.8982, timestamp: first.timestamp + 20_000 }], 'foreground', trip);
    const overseas = await recordFixes([second, { ...second, latitude: 37.7752, timestamp: second.timestamp + 20_000 }], 'foreground', trip);
    expect(overseas?.strokes[0].from).toBeNull();
    await resolveNewTerritories({ drain: true });
    expect(await pendingCatalogs()).toEqual([{ country: 'USA', points: 2 }]);
    const db = await database();
    const physical = await getStats();
    const route = await db.getAllAsync('SELECT timestamp,segment FROM route_points ORDER BY timestamp');
    expect(route).toHaveLength(4);
    expect(physical.meters).toBeGreaterThan(40);
    expect(physical.meters).toBeLessThan(50);
    expect(await db.getAllAsync('SELECT territory_id FROM geography_visits ORDER BY territory_id')).toEqual([
      { territory_id: 'country:IRL' }, { territory_id: 'country:USA' }, { territory_id: 'region:IRL:CORK' },
    ]);
    lookup.mockResolvedValue({ ...found, status: 'confirmed', country: destination, territories: [{ id: 'region:USA:CA' }] });
    await replayCountry('USA');
    await replayCountry('USA');
    expect(await pendingCatalogs()).toEqual([]);
    expect(await db.getAllAsync("SELECT first_seen_at,last_seen_at FROM geography_visits WHERE territory_id='region:USA:CA'"))
      .toEqual([{ first_seen_at: second.timestamp, last_seen_at: second.timestamp + 20_000 }]);
    expect(await db.getAllAsync('SELECT timestamp,segment FROM route_points ORDER BY timestamp')).toEqual(route);
    expect(await getStats()).toEqual(physical);
  } finally { lookup.mockReset(); }
});

test('rolls back every step of a failed legacy migration and succeeds after the obstacle is removed', async () => {
  const { openDatabaseAsync } = jest.requireMock('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate, currentSchemaVersion } = jest.requireActual<typeof import('../src/database/schema')>('../src/database/schema');
  const db = await openDatabaseAsync('migration-rollback.sqlite');
  try {
    await migrate(db, 7);
    await db.runAsync('INSERT INTO cells(id,latitude,longitude,area,tile_key) VALUES(?,?,?,?,?)',
      cell.id, cell.latitude, cell.longitude, cell.area, spatialKey(cell));
    await db.execAsync('CREATE TABLE poi_evidence (id INTEGER)');
    await expect(migrate(db)).rejects.toThrow();
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 7 });
    expect(await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name='geography_pending'")).toBeNull();
    expect(await db.getAllAsync('SELECT id,area FROM cells')).toEqual([{ id: cell.id, area: cell.area }]);
    await db.execAsync('DROP TABLE poi_evidence');
    await migrate(db);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: currentSchemaVersion });
    expect(await db.getAllAsync('SELECT id,area FROM cells')).toEqual([{ id: cell.id, area: cell.area }]);
  } finally { await db.closeAsync(); }
});

test('recognizes a corrupt database file without changing its contents', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { localDataFailure } = require('../src/database/failures') as typeof import('../src/database/failures');
  const { writeFixture, readFixture } = jest.requireMock('expo-sqlite');
  const bytes = new Uint8Array(512).fill(37);
  writeFixture('corrupt-qa.sqlite', bytes);
  const db = await openDatabaseAsync('corrupt-qa.sqlite');
  try {
    let failure: unknown;
    try { await migrate(db); } catch (error) { failure = error; }
    expect(localDataFailure(failure)).toBe('databaseCorrupt');
    expect(new Uint8Array(readFixture('corrupt-qa.sqlite'))).toEqual(bytes);
  } finally { await db.closeAsync(); }
});

test('persists a received batch before reduction, rolls back a temporary failure and replays it only once', async () => {
  const { gpsDiagnostics, gpsSnapshot, processGpsPage, queueGpsFixes } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const trip = await createTrip('foreground');
  const first = (await activeTrip())!.startedAt + 10;
  const sample = { ...position, timestamp: first };
  const next = { ...sample, longitude: sample.longitude + .00028, timestamp: first + 4_000 };
  await queueGpsFixes([next, sample, next, { ...next, latitude: 180 }, { ...next, timestamp: first + 5_000, accuracy: 300 }],
    'foreground', first + 6_000, trip, 'real', { count: 5, appState: 'active' });
  const connection = fixture.openFixture(names.real);
  try {
    expect(connection.prepare('SELECT count(*) AS n FROM gps_inbox').get()?.n).toBe(2);
    expect(await gpsDiagnostics()).toMatchObject({ received: 5, rejected: 3, processed: 0, last_mode: 'foreground',
      last_app_state: 'active', last_rejection: 'accuracy' });
    expect((await readExplorationProgress('real')).stats.meters).toBe(0);
    connection.exec("CREATE TRIGGER fail_gps BEFORE UPDATE OF last_processed ON gps_runtime BEGIN SELECT RAISE(ABORT,'temporary GPS test failure'); END");
    await expect(processGpsPage()).rejects.toThrow('temporary GPS test failure');
    expect((await gpsSnapshot()).pending).toBe(2);
    expect((await readExplorationProgress('real')).stats.cells).toBe(0);
    connection.exec('DROP TRIGGER fail_gps');
    expect((await processGpsPage())?.strokes).toHaveLength(2);
    expect(await gpsDiagnostics()).toMatchObject({ processed: 2 });
    await queueGpsFixes([sample, next], 'foreground', first + 7_000, trip);
    expect(await processGpsPage()).toBeNull();
    expect((await gpsSnapshot())).toMatchObject({ pending: 0, last_valid: next.timestamp, last_processed: next.timestamp });
    expect((await readExplorationProgress('real')).stats.meters).toBeGreaterThan(20);
  } finally { connection.close(); }
});

test('migrates the former implicit foreground permission without upgrading automatic background consent', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const db = await openDatabaseAsync('phase14-consent.db');
  try {
    await migrate(db, 10);
    await db.runAsync("INSERT INTO preferences VALUES('automaticExploration','true')");
    await migrate(db);
    expect(await db.getFirstAsync("SELECT value FROM preferences WHERE key='trackingProfile'")).toEqual({ value: 'foreground' });
    expect(await db.getFirstAsync('SELECT pending FROM gps_runtime WHERE id=1')).toEqual({ pending: 0 });
  } finally { await db.closeAsync(); }
});

test('auto capture starts on evidence, closes after prolonged rest and resumes without a manual expedition', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture, setGpsPaused } =
    require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const { expeditionIdleMs } = require('../src/location/trackingPolicy') as typeof import('../src/location/trackingPolicy');
  try {
    await setAutomaticCapture(true, 'simulation');
    const start = (await gpsSnapshot('simulation')).enabled_at + 10;
    expect(await activeTrip('simulation')).toBeNull();
    const walking = [0, 1, 2].map((index) => ({ ...position, latitude: position.latitude + (index - 3) * .00012,
      timestamp: start + index * 10_000, speed: 1.4 }));
    const samples = [...walking, ...Array.from({ length: expeditionIdleMs / 10_000 + 4 },
      (_, index) => ({ ...position, timestamp: start + (index + 3) * 10_000, speed: 0 }))];
    await queueGpsFixes(samples, 'background', samples.at(-1)!.timestamp, undefined, 'simulation');
    while ((await processGpsPage('simulation'))?.more) { /* El mateix codi que recupera cada pàgina després de reobrir. */ }
    expect(await activeTrip('simulation')).toBeNull();
    const { trips } = await readJournalPage('simulation', '');
    expect(trips).toHaveLength(1);
    const db = await database('simulation');
    const afterClose = await db.getFirstAsync<{ count: number }>('SELECT count(*) AS count FROM poi_evidence WHERE trip_id=? AND timestamp>?',
      trips[0].id, trips[0].endedAt);
    expect(afterClose?.count).toBeGreaterThan(0);
    expect(await db.getFirstAsync('SELECT count(*) AS count FROM route_points WHERE trip_id=? AND timestamp>?',
      trips[0].id, trips[0].endedAt)).toEqual({ count: 0 });
    const last = samples.at(-1)!;
    const departure = { ...last, longitude: last.longitude + .0002, speed: 1.4, timestamp: last.timestamp + 8_000 };
    await queueGpsFixes([departure], 'background', departure.timestamp, undefined, 'simulation');
    await processGpsPage('simulation');
    expect(await activeTrip('simulation')).toBeNull();
    const underway = { ...departure, longitude: departure.longitude + .0002, timestamp: departure.timestamp + 8_000 };
    await queueGpsFixes([underway], 'background', underway.timestamp, undefined, 'simulation');
    await processGpsPage('simulation');
    expect(await activeTrip('simulation')).toMatchObject({ automatic: 1, startedAt: departure.timestamp });
    const before = await getStats('simulation');
    await setGpsPaused(true, 'simulation');
    expect(await queueGpsFixes([{ ...departure, timestamp: departure.timestamp + 5_000 }], 'background', departure.timestamp + 5_000,
      undefined, 'simulation')).toBe(false);
    expect(await getStats('simulation')).toEqual(before);
    expect((await gpsSnapshot('real')).automatic).toBe(false);
  } finally { await setAutomaticCapture(false, 'simulation'); }
});

test('finishing a diary entry keeps automatic capture active and lets the queue recover first', async () => {
  const { finishWithAutomaticCapture, gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture } =
    require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const { readOverviewPoints, readOverviewSegments } = require('../src/database/fogCells') as typeof import('../src/database/fogCells');
  const { spatialKey } = require('../src/utils/spatialTiles') as typeof import('../src/utils/spatialTiles');
  const scope = 'simulation';
  await setAutomaticCapture(true, scope);
  const manual = await createTrip('background', scope);
  const start = (await activeTrip(scope))!.startedAt + 10;
  await queueGpsFixes([{ ...position, timestamp: start }], 'background', start, manual, scope);
  await processGpsPage(scope);
  const trip = (await activeTrip(scope))!;
  const last = { ...position, timestamp: start + 5_000 };
  await queueGpsFixes([last], 'background', last.timestamp, undefined, scope);
  expect(await finishWithAutomaticCapture(trip.id, scope)).toBe(false);
  await processGpsPage(scope);
  expect(await finishWithAutomaticCapture(trip.id, scope)).toBe(true);
  expect(await gpsSnapshot(scope)).toMatchObject({ automatic: true, paused: 0, pending: 0 });
  const samples = [1, 2, 3].map((i) => ({ ...position, timestamp: last.timestamp + 6_000 * i, speed: 0 }));
  await queueGpsFixes(samples, 'background', samples.at(-1)!.timestamp, undefined, scope);
  await processGpsPage(scope);
  expect(await activeTrip(scope)).toBeNull();
  const db = await database(scope);
  const prefix = spatialKey(position).slice(0, 3);
  expect(await readOverviewPoints(db, [prefix])).toHaveLength(1);
  expect(await readOverviewPoints(db, [prefix], start)).toEqual([]);
  expect(await readOverviewPoints(db, [prefix], undefined, start + 10)).toEqual([]);
  const walking = [1, 2, 3].map((i) => ({ ...position, longitude: position.longitude + .0002 * i,
    timestamp: samples.at(-1)!.timestamp + 8_000 * i, speed: 1.6 }));
  await queueGpsFixes(walking.reverse(), 'background', walking[0].timestamp, undefined, scope);
  await processGpsPage(scope);
  expect(await activeTrip(scope)).toMatchObject({ automatic: 1 });
  expect((await readOverviewSegments(db, [prefix])).length).toBeGreaterThan(0);
  expect(await readOverviewSegments(db, [prefix], start)).toEqual([]);
  expect(await queueGpsFixes(walking, 'background', walking[0].timestamp, undefined, scope)).toBe(false);
});

test('automatically records a simulated half-hour walk without loading the historical samples', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  try {
    await setAutomaticCapture(true, 'simulation');
    const start = (await gpsSnapshot('simulation')).enabled_at + 1;
    const walk = Array.from({ length: 181 }, (_, index) => ({ ...position, latitude: position.latitude + index * .0001169,
      timestamp: start + 10_000 * index, speed: 1.3 }));
    await queueGpsFixes(walk, 'background', walk.at(-1)!.timestamp, undefined, 'simulation');
    while ((await processGpsPage('simulation'))?.more) { /* Pàgines petites, també en tornar d'una interrupció. */ }
    const entry = await activeTrip('simulation');
    expect(entry).toMatchObject({ automatic: 1, durationMs: 1_790_000, startedAt: start + 10_000 });
    expect(entry?.meters).toBeGreaterThan(2_300);
    expect(entry?.meters).toBeLessThan(2_400);
    expect(entry?.newCells).toBeGreaterThan(0);
    expect((await gpsSnapshot('simulation')).pending).toBe(0);
  } finally { await setAutomaticCapture(false, 'simulation'); }
}, 60_000);

test.each([5, 30, 120, 480])('standing still for %i minutes cannot start an automatic expedition', async (minutes) => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture } =
    require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const scope = 'simulation';
  await setAutomaticCapture(true, scope);
  const start = (await gpsSnapshot(scope)).enabled_at + 1;
  const fixes = Array.from({ length: Math.floor(minutes * 60_000 / 21_000) + 1 }, (_, index) => ({
    ...position, timestamp: start + index * 21_000, speed: 0, latitude: position.latitude + Math.sin(index * 2.3) * .000043,
  }));
  await queueGpsFixes(fixes, 'background', fixes.at(-1)!.timestamp, undefined, scope);
  while ((await processGpsPage(scope))?.more) { /* La cua avança sense crear cap expedició. */ }
  expect(await activeTrip(scope)).toBeNull();
  const db = await database(scope);
  expect(await db.getAllAsync('SELECT trip_id,discovery_radius,origin_lat FROM territory_strokes'))
    .toEqual([{ trip_id: 0, discovery_radius: 40, origin_lat: null }]);
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM route_points')).toEqual({ count: 0 });
  expect(await getStats(scope)).toMatchObject({ meters: 0, trips: 0, cells: expect.any(Number) });
  expect((await getStats(scope)).cells).toBeGreaterThan(0);
  expect(await gpsSnapshot(scope)).toMatchObject({ pending: 0, motion: { mode: 'resting' } });
});

test('preserves a v14 backup and the existing cascade, with valid presence evidence outside expeditions', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { backupVersion, validateBackup } = require('../src/database/backupValidation') as typeof import('../src/database/backupValidation');
  const old = await openDatabaseAsync('gps-f36-v14.db');
  const reference = await openDatabaseAsync('gps-f36-reference.db');
  try {
    await migrate(old, 14);
    await migrate(reference, 14);
    await old.runAsync(`INSERT INTO trips(id,started_at,mode,paused_at,recording_since) VALUES(1,10,'background',20,10)`);
    await old.runAsync(`INSERT INTO route_points(trip_id,timestamp,latitude,longitude,accuracy,segment,discovery_radius,fog_key)
      VALUES(1,15,28,-15,5,0,40,?)`, spatialKey(position));
    await old.runAsync('INSERT INTO poi_evidence VALUES (1,15,10,28,-15,5,0,NULL,NULL,NULL)');
    expect(await backupVersion(old)).toBe(14);
    await expect(validateBackup(old, reference)).resolves.toBeUndefined();
    await old.execAsync('PRAGMA query_only=OFF; PRAGMA trusted_schema=ON');
    await migrate(old);
    await migrate(reference);
    expect(await backupVersion(old)).toBe(16);
    expect(await old.getFirstAsync('SELECT paused FROM gps_runtime')).toEqual({ paused: 1 });
    expect(await old.getFirstAsync('SELECT trip_id,linked_trip,timestamp FROM poi_evidence')).toEqual({ trip_id: 1, linked_trip: 1, timestamp: 15 });
    await old.runAsync(`INSERT INTO poi_evidence VALUES(0,23,20,28,-15,5,0,NULL,NULL,NULL)`);
    await old.runAsync(`INSERT INTO geography_pending(trip_id,timestamp,latitude,longitude,accuracy) VALUES(0,23,28,-15,5)`);
    await old.runAsync('DELETE FROM trips WHERE id=1');
    expect(await old.getAllAsync('SELECT trip_id,linked_trip FROM poi_evidence')).toEqual([{ trip_id: 0, linked_trip: null }]);
    expect(await old.getFirstAsync('SELECT trip_id FROM territory_strokes')).toEqual({ trip_id: 1 });
    await expect(validateBackup(old, reference)).resolves.toBeUndefined();
  } finally { await old.closeAsync(); await reference.closeAsync(); }
});

test('keeps discovering during a paused expedition and cuts the route cleanly on resume', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture, setExpeditionPaused, setGpsPaused } =
    require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1_801_871_000_000);
  const scope = 'simulation';
  const start = Date.now();
  try {
    await setAutomaticCapture(true, scope);
    const trip = await createTrip('background', scope);
    const first = { ...position, timestamp: start + 1_000 };
    await queueGpsFixes([first], 'background', first.timestamp, undefined, scope);
    clock.mockReturnValue(start + 2_000);
    expect(await setExpeditionPaused(trip, true, 'background', scope)).toBe(false);
    await processGpsPage(scope);
    expect(await setExpeditionPaused(trip, true, 'background', scope)).toBe(true);

    const moving = [1, 2, 3].map((step) => ({ ...first, latitude: first.latitude + step * .00035,
      timestamp: start + step * 5_000, speed: 7.8 }));
    await Promise.all([queueGpsFixes(moving, 'background', moving[2].timestamp, undefined, scope),
      queueGpsFixes(moving, 'background', moving[2].timestamp, undefined, scope)]);
    const detached = await processGpsPage(scope);
    const db = await database(scope);
    expect(detached?.strokes).toHaveLength(3);
    expect(await db.getFirstAsync('SELECT count(*) AS count FROM route_points')).toEqual({ count: 1 });
    expect(await getStats(scope)).toMatchObject({ trips: 0 });
    expect((await getStats(scope)).meters).toBeGreaterThan(65);
    expect(await activeTrip(scope)).toMatchObject({ id: trip, meters: 0, pausedAt: start + 2_000 });
    expect(await gpsSnapshot(scope)).toMatchObject({ paused: 0, pending: 0 });

    clock.mockReturnValue(start + 16_000);
    expect(await setExpeditionPaused(trip, false, 'background', scope)).toBe(true);
    await queueGpsFixes([{ ...moving[2], timestamp: start + 18_000 }], 'background', start + 18_000, undefined, scope);
    expect((await processGpsPage(scope))?.strokes[0].from).toBeNull();
    expect(await db.getFirstAsync('SELECT count(*) AS count FROM route_points')).toEqual({ count: 2 });
    await setGpsPaused(true, scope);
    expect(await queueGpsFixes([{ ...first, timestamp: start + 20_000 }], 'background', start + 20_000, undefined, scope)).toBe(false);
  } finally { clock.mockRestore(); await setAutomaticCapture(false, scope); }
});

test('replaces a pending duplicate with the better whole observation and preserves committed effects', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const trip = await createTrip('background');
  const timestamp = (await activeTrip())!.startedAt + 1;
  const poor = { ...position, accuracy: 16, timestamp, speed: 0, altitude: 700 };
  const precise = { ...position, latitude: position.latitude + .00003, accuracy: 4, timestamp, speed: 1.2, altitude: null };
  for (const fix of [poor, precise, { ...poor, accuracy: 30 }, poor]) await queueGpsFixes([fix], 'background', timestamp, trip);
  const db = await database();
  expect(await db.getFirstAsync('SELECT latitude,accuracy,speed,altitude FROM gps_inbox')).toMatchObject({
    latitude: precise.latitude, accuracy: 4, speed: 1.2, altitude: null,
  });
  expect(await gpsSnapshot()).toMatchObject({ pending: 1 });
  await processGpsPage();
  const committed = await getStats();
  expect(await queueGpsFixes([{ ...precise, accuracy: 2 }], 'background', timestamp + 1, trip)).toBe(false);
  expect(await gpsSnapshot()).toMatchObject({ pending: 0, last_processed: timestamp });
  expect(await getStats()).toEqual(committed);
});

test('a probable flight cannot visit territories and a landing starts a fresh ground segment', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const trip = await createTrip('background');
  const t = (await activeTrip())!.startedAt + 1;
  const points = [
    { ...position, timestamp: t, speed: 1 },
    { ...position, latitude: 36, longitude: -13, timestamp: t + 4_000, speed: 210, altitude: 9_100, altitudeAccuracy: 20 },
    { ...position, latitude: 37, longitude: -12, timestamp: t + 8_000, speed: 160, altitude: 7_000, altitudeAccuracy: 20 },
    ...[1, 2, 3, 4].map((n) => ({ ...position, latitude: 40.471, longitude: -3.561, timestamp: t + 8_000 + n * 5_000, speed: 0 })),
  ];
  await queueGpsFixes(points, 'background', t + 30_000, trip);
  const result = await processGpsPage();
  expect(result?.strokes.map(({ from }) => from)).toEqual([null, null]);
  expect((await getStats()).meters).toBe(0);
  expect((await gpsSnapshot()).last_valid).toBe(points.at(-1)!.timestamp);
});

const stressGps = (process.env.TERRA_GPS_BENCHMARK === '1' ? test : test.skip);
stressGps('benchmarks bounded GPS pages against one million queued observations', async () => {
  const { gpsSnapshot, processGpsPage, queueGpsFixes } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const { write } = require('../src/database/database') as typeof import('../src/database/database');
  const results = [];
  for (const entries of [1_000, 10_000, 100_000, 1_000_000]) {
    const db = await database('simulation');
    const earlier = await activeTrip('simulation');
    if (earlier) await finishTrip(earlier.id, 'simulation');
    await eraseProgress('simulation', true);
    await db.execAsync('VACUUM');
    const trip = await createTrip('foreground', 'simulation');
    const start = (await activeTrip('simulation'))!.startedAt;
    const begin = performance.now();
    await write(async (db) => {
      await db.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO gps_inbox SELECT ?+i*5000,?, 'foreground','foreground',28.12611,-15.43675,5,0,NULL,NULL FROM n`,
      entries, start, trip);
      const segmentCount = Math.min(100_000, entries);
      await db.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO unlock_lines(bucket,timestamp,from_lat,from_lon,to_lat,to_lon,mm,pending)
        SELECT '8b3c00000000000',i,28.12611,-15.43675,28.12615,-15.43675,4400,'' FROM n`, segmentCount);
      await db.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO poi_visits SELECT 'poi:LAB:'||i, 'Lab', 'Lab', 'culture', i,i,180000,1,'["country:ESP"]',1 FROM n`,
      Math.min(5_000, entries / 10));
    }, 'simulation');
    const loadMs = performance.now() - begin;
    const pages = [];
    for (let i = 0; i < 8; i++) {
      const started = performance.now();
      await processGpsPage('simulation');
      pages.push(performance.now() - started);
    }
    const measure = performance.now();
    const snap = await gpsSnapshot('simulation');
    const statusMs = performance.now() - measure;
    const receipt = { ...position, timestamp: start + entries * 5000 + 5000 };
    const queueStart = performance.now();
    await queueGpsFixes([receipt], 'foreground', receipt.timestamp, trip, 'simulation');
    const receiptMs = performance.now() - queueStart;
    const { page_count: pageCount } = (await db.getFirstAsync<{ page_count: number }>('PRAGMA page_count'))!;
    const { page_size: pageSize } = (await db.getFirstAsync<{ page_size: number }>('PRAGMA page_size'))!;
    const sorted = pages.sort((a, b) => a - b);
    results.push({ entries, loadMs, statusMs, receiptMs, pageMedianMs: sorted[4], pageMaxMs: sorted[7], bytes: pageCount * pageSize,
      rss: process.memoryUsage().rss, pending: snap.pending });
    expect(snap.pending).toBe(entries - 128);
    expect(await db.getFirstAsync('PRAGMA quick_check')).toEqual({ quick_check: 'ok' });
  }
  const output = process.env.TERRA_GPS_BENCHMARK_OUTPUT;
  if (output) {
    const { writeFileSync } = require('node:fs') as typeof import('node:fs');
    writeFileSync(output, JSON.stringify(results, null, 2));
  }
  console.log('GPS_BENCHMARK', JSON.stringify(results));
}, 180_000);

test('distinguishes Android directory picker cancellation from a backup write failure', () => {
  expect(directoryPickerCancelled({ code: 'ERR_PICKER_CANCELLED' })).toBe(true);
  expect(directoryPickerCancelled(new Error("Call to function 'FileSystem.pickDirectoryAsync' has been rejected.\n→ Caused by: The file picker was cancelled by the user"))).toBe(true);
  expect(directoryPickerCancelled(new Error('Permission denied writing the backup'))).toBe(false);
});

test('preserves data on a real SQLite full-disk failure and refuses a future schema', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { atomicWrite } = require('../src/database/transaction') as typeof import('../src/database/transaction');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { localDataFailure } = require('../src/database/failures') as typeof import('../src/database/failures');
  const db = await openDatabaseAsync('stability-qa.sqlite');
  try {
    await db.execAsync("CREATE TABLE saved (text TEXT); INSERT INTO saved VALUES ('original'); PRAGMA max_page_count = 2");
    let failure: unknown;
    try {
      await atomicWrite(db, async (transaction) => {
        await transaction.runAsync('UPDATE saved SET text = ?', 'changed');
        await transaction.runAsync('INSERT INTO saved VALUES (zeroblob(1048576))');
      });
    } catch (error) { failure = error; }
    expect(localDataFailure(failure)).toBe('storageFull');
    expect(await db.getAllAsync('SELECT text FROM saved')).toEqual([{ text: 'original' }]);
    await db.execAsync('PRAGMA user_version = 999');
    await expect(migrate(db)).rejects.toMatchObject({ failure: 'databaseNewer' });
    expect(await db.getAllAsync('SELECT text FROM saved')).toEqual([{ text: 'original' }]);
  } finally { await db.closeAsync(); }
});

test('groups local discovery notifications, retries a failed delivery and respects the system permission', async () => {
  const notices = jest.requireActual<typeof import('../src/location/gpsNotices')>('../src/location/gpsNotices');
  const native = jest.requireMock('expo-notifications') as {
    getPermissionsAsync: jest.Mock;
    scheduleNotificationAsync: jest.Mock;
    dismissNotificationAsync: jest.Mock;
  };
  const db = await database();
  await db.execAsync(`
    INSERT OR REPLACE INTO preferences VALUES ('localGpsNoticesSince','1'),('language','en');
    INSERT INTO poi_visits VALUES ('poi:QA:capital','Capital','Capital','capital',2,2,0,1,'[]',1),
      ('poi:QA:landmark','Landmark','Lugar','monument',2,2,0,1,'[]',1);
    INSERT INTO poi_events VALUES ('poi:QA:capital',2,0),('poi:QA:landmark',2,0);
    INSERT INTO unlock_awards VALUES ('region:QA:A','region','Region','Region',2,'traveler',1,1,'{}',0),
      ('zone:QA:A','zone','Zone','Zona',2,'explorer',1,1,'{}',0),
      ('country:QA','country','Country','País',2,'all-zones',1,1,'{}',0);
  `);
  native.getPermissionsAsync.mockResolvedValue({ granted: false });
  expect(await notices.gpsNoticesEnabled()).toBe(false);
  await notices.sendGpsNotice();
  expect(native.scheduleNotificationAsync).not.toHaveBeenCalled();

  native.getPermissionsAsync.mockResolvedValue({ granted: true });
  native.scheduleNotificationAsync.mockRejectedValueOnce(new Error('Temporary notification failure'));
  await expect(notices.sendGpsNotice()).rejects.toThrow('Temporary notification failure');
  expect(await db.getAllAsync('SELECT id FROM gps_notices')).toEqual([]);
  native.scheduleNotificationAsync.mockClear().mockResolvedValue('terra-uncovered-exploration');
  await Promise.all([notices.sendGpsNotice(), notices.sendGpsNotice()]);
  expect(native.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(native.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
    identifier: 'terra-uncovered-exploration', content: { title: 'Terra Uncovered', body: 'New discoveries · 5.', sound: false },
  }));
  expect(await db.getFirstAsync('SELECT count(*) AS count FROM gps_notices')).toEqual({ count: 5 });
  await notices.enableGpsNotices(false);
  expect(native.dismissNotificationAsync).toHaveBeenCalledWith('terra-uncovered-exploration');
  expect(await notices.gpsNoticesEnabled()).toBe(false);
});


test('publishes the first GPS achievement transactionally and claims its celebration once', async () => {
  const { readDiscoveries, claimCelebration, reviewDiscoveries } =
    require('../src/database/discoveryPresentations') as typeof import('../src/database/discoveryPresentations');
  await eraseProgress('real', true);
  expect((await readDiscoveries()).total).toBe(0);
  const trip = await createTrip('foreground');
  const timestamp = (await activeTrip())!.recordingSince + 1;
  await recordFixes([{ ...position, accuracy: 80, timestamp }], 'foreground', trip);
  expect((await readDiscoveries()).total).toBe(0);
  await recordFixes([{ ...position, timestamp: timestamp + 1 }], 'foreground', trip);
  const first = await readDiscoveries();
  expect(first.entries[0]).toMatchObject({ id: 'achievement:firstTitle', announced: 0 });
  expect(first.area).toBeGreaterThan(0);
  expect(first.millimeters).toBe(0);
  const claims = await Promise.all([
    claimCelebration(first.generation, first.entries[0].id), claimCelebration(first.generation, first.entries[0].id),
  ]);
  expect(claims.filter(Boolean)).toHaveLength(1);
  // Tornar a obrir el lector manté la novetat fins que hi hagi una decisió explícita.
  expect((await readDiscoveries()).entries[0]).toMatchObject({ id: 'achievement:firstTitle', announced: 1 });
  await reviewDiscoveries(first);
  expect(await readDiscoveries()).toMatchObject({ previousArea: first.area, total: 0 });
  expect((await getStats()).area).toBe(first.area);
});

test('rejects a stale review after restore and retains late events committed out of order', async () => {
  const { readDiscoveries, reviewDiscoveries, resetDiscoveryReview, recentDiscoveries } =
    require('../src/database/discoveryPresentations') as typeof import('../src/database/discoveryPresentations');
  const { write } = require('../src/database/database') as typeof import('../src/database/database');
  await expect(write(async (db) => {
    await db.runAsync("INSERT INTO achievements VALUES ('firstArea',1300)");
    throw new Error('transaction interrupted');
  })).rejects.toThrow('interrupted');
  expect((await readDiscoveries()).total).toBe(0);
  await write((db) => db.runAsync("INSERT INTO achievements VALUES ('firstKm',1000)"));
  const old = await readDiscoveries();
  await write(resetDiscoveryReview);
  await write((db) => db.runAsync("INSERT INTO achievements VALUES ('firstDay',500)"));
  await reviewDiscoveries(old, true);
  const current = await readDiscoveries();
  expect(current.generation).not.toBe(old.generation);
  expect(current.entries).toHaveLength(1);
  expect(current.entries[0]).toMatchObject({ id: 'achievement:firstDay', occurred_at: 500 });
  await reviewDiscoveries(current, true);
  expect((await readDiscoveries()).total).toBe(0);
  expect((await recentDiscoveries()).map(({ id }) => id)).toEqual(['achievement:firstKm', 'achievement:firstDay']);
});

test('the v15 migration keeps existing progress and only enqueues post-migration facts', async () => {
  const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
  const { backupVersion, validateBackup } = require('../src/database/backupValidation') as typeof import('../src/database/backupValidation');
  const db = await openDatabaseAsync('discoveries-v15.db');
  const reference = await openDatabaseAsync('discoveries-v15-reference.db');
  try {
    await migrate(db, 15);
    await migrate(reference, 15);
    await db.runAsync("INSERT INTO achievements VALUES ('firstTitle',1000)");
    await db.runAsync("INSERT INTO preferences VALUES ('welcomed','true')");
    expect(await backupVersion(db)).toBe(15);
    await validateBackup(db, reference);
    await db.execAsync('PRAGMA query_only=OFF; PRAGMA trusted_schema=ON');
    await migrate(db);
    expect(await backupVersion(db)).toBe(16);
    expect(await db.getAllAsync('SELECT * FROM discovery_presentations')).toEqual([]);
    expect(await db.getFirstAsync("SELECT value FROM preferences WHERE key='welcomed'")).toEqual({ value: 'true' });
    expect(await db.getFirstAsync("SELECT unlocked_at FROM achievements WHERE id='firstTitle'")).toEqual({ unlocked_at: 1000 });
    await db.runAsync("INSERT INTO achievements VALUES ('firstArea',2000)");
    expect(await db.getFirstAsync('SELECT id FROM discovery_presentations')).toEqual({ id: 'achievement:firstArea' });
  } finally { await reference.closeAsync(); await db.closeAsync(); }
});
