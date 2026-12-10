/// <reference types="node" />
// Fa servir SQLite real i els paquets publicats. Només se substitueix el pont natiu d'Expo.
/* eslint-disable @typescript-eslint/no-require-imports -- Cal preparar els ponts de prova abans de carregar els mòduls. */
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Coordinate, Fix } from '../src/types/exploration';

const node = require('node:process') as typeof import('node:process');
const sqlite = node.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
const fs = node.getBuiltinModule('node:fs') as typeof import('node:fs');
const os = node.getBuiltinModule('node:os') as typeof import('node:os');
const path = node.getBuiltinModule('node:path') as typeof import('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'terra-unlock-'));
const handles = new Set<import('node:sqlite').DatabaseSync>();
let afterFirstAwardRead: (() => void) | undefined;
const installed = new Set(['world', 'ESP', 'IRL', 'USA', 'PRT']);
const catalogFile = (name: string) => {
  const [, type, code] = name.match(/^(places-)?([\w-]+)-\d+-[0-9a-f]+\.db$/) ?? [];
  return installed.has(code) ? path.resolve('catalogs', type ? 'landmarks' : 'geography', `${code}.db`) : '';
};

jest.doMock('expo-file-system', () => ({
  Paths: { document: 'unused' },
  Directory: class { uri = 'catalogs'; },
  File: class {
    constructor(private directory: unknown, private name: string) {}
    get exists() { return !!catalogFile(this.name); }
    get size() { return this.exists ? fs.statSync(catalogFile(this.name)).size : 0; }
  },
}));
jest.doMock('expo-crypto', () => ({}));
jest.doMock('../assets/geography/world.db', () => 1);
jest.doMock('../assets/geography/IRL.db', () => 2);
jest.doMock('../assets/geography/ESP.db', () => 3);
jest.doMock('../assets/landmarks/world.db', () => 4);
jest.doMock('../assets/landmarks/IRL.db', () => 5);
jest.doMock('../assets/landmarks/ESP.db', () => 6);
jest.doMock('expo-sqlite', () => ({
  openDatabaseAsync: async (name: string, _options?: unknown, catalog?: string) => {
    const db = new sqlite.DatabaseSync(catalog ? catalogFile(name) : path.join(dir, name), { readOnly: !!catalog });
    handles.add(db);
    return {
      execAsync: async (sql: string) => db.exec(sql),
      runAsync: async (sql: string, ...args: import('node:sqlite').SQLInputValue[]) => {
        const result = db.prepare(sql).run(...args);
        return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
      },
      getFirstAsync: async (sql: string, ...args: import('node:sqlite').SQLInputValue[]) => {
        const row = db.prepare(sql).get(...args) ?? null;
        if (!catalog && sql.includes('SELECT * FROM unlock_awards WHERE territory IN') && afterFirstAwardRead) {
          const writer = afterFirstAwardRead;
          afterFirstAwardRead = undefined;
          writer();
        }
        return row;
      },
      getAllAsync: async (sql: string, ...args: import('node:sqlite').SQLInputValue[]) => db.prepare(sql).all(...args),
      closeAsync: async () => { db.close(); handles.delete(db); },
    };
  },
}));

const { openDatabaseAsync } = require('expo-sqlite') as typeof import('expo-sqlite');
const { migrate } = require('../src/database/schema') as typeof import('../src/database/schema');
const { activeTrip, createTrip, eraseProgress, finishTrip, recordFixes, readExplorationProgress } =
  require('../src/database/explorationRepository') as typeof import('../src/database/explorationRepository');
const { resolveSimulatedLandmarkSamples } = require('../src/database/landmarkVisits') as typeof import('../src/database/landmarkVisits');
const { resolveSimulatedTerritories } = require('../src/database/territoryQueue') as typeof import('../src/database/territoryQueue');
const { database, write } = require('../src/database/database') as typeof import('../src/database/database');
const { processUnlocks, territorialProgress, recentAwards } = require('../src/database/unlocks') as typeof import('../src/database/unlocks');
const { totalNewDistance, captureNewDistance, attributeNewDistance } = require('../src/database/unlockDistance') as typeof import('../src/database/unlockDistance');
const { getLandmark, landmarkInfo, visibleLandmarks } = require('../src/landmarks/catalog') as typeof import('../src/landmarks/catalog');
const { invalidateGeographicLookup, locateTerritories } = require('../src/geography/locate') as typeof import('../src/geography/locate');
const { loadRewardGeometry, revealTerritories } = require('../src/maps/unlockGeometry') as typeof import('../src/maps/unlockGeometry');
const { composePhysicalFog, containsTerrain, initialFog, worldBounds } = require('../src/maps/fog') as typeof import('../src/maps/fog');
const { discoveredTerrain } = require('../src/maps/territoryGeometry') as typeof import('../src/maps/territoryGeometry');
const { interpolateOnSphere } = require('../src/exploration/sphere') as typeof import('../src/exploration/sphere');
const { distanceMeters } = require('../src/utils/geo') as typeof import('../src/utils/geo');
const { searchAtlas } = require('../src/services/discoverAtlas') as typeof import('../src/services/discoverAtlas');
const { passportLedger, passportSummary, countStamps, discoveriesAfter, progressInPeriod, expeditionDiscoveries, postcardCountries, stampDates } =
  require('../src/database/discoveryLedger') as typeof import('../src/database/discoveryLedger');
const { countryPreview } = require('../src/geography/catalog') as typeof import('../src/geography/catalog');
const { removeDownloadedCatalog } = require('../src/geography/catalog') as typeof import('../src/geography/catalog');
const { unlockDefinition } = require('../src/unlock/catalog') as typeof import('../src/unlock/catalog');
const { estimateRevealedArea } = require('../src/maps/revealedArea') as typeof import('../src/maps/revealedArea');
const { getFinishedTrip } = require('../src/database/explorationRepository') as typeof import('../src/database/explorationRepository');

const km = 1_000_000;
const time = 1_790_000_000_000;
const cork = { latitude: 51.8980, longitude: -8.4740 };
const clock = jest.spyOn(Date, 'now');

async function photoFixture(name: string, center: [number, number, number]) {
  const output = node.env.TERRA_ATLAS_VISUAL_FIXTURES;
  if (!output) return;
  fs.mkdirSync(output, { recursive: true });
  // Una còpia autocontinguda amb només dades sintètiques per al perfil de l'emulador.
  await write((db) => db.runAsync("INSERT OR REPLACE INTO preferences VALUES('welcomed','true'),('language','en'),('atlasViewport',?)",
    JSON.stringify([...center, 0])), 'simulation');
  const file = path.join(output, name + '.db');
  await (await database('simulation')).runAsync('VACUUM INTO ?', file);
  const fixture = new sqlite.DatabaseSync(file);
  try {
    fixture.exec('UPDATE trips SET ended_at=COALESCE(last_time,started_at) WHERE ended_at IS NULL');
    fixture.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } finally { fixture.close(); }
}

beforeEach(async () => {
  clock.mockReturnValue(time);
  await eraseProgress('simulation', true);
  invalidateGeographicLookup();
});
afterAll(() => {
  clock.mockRestore();
  for (const handle of handles) handle.close();
  for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, file));
  fs.rmdirSync(dir);
});

async function tripAt(timestamp = time) {
  clock.mockReturnValue(timestamp);
  return createTrip('foreground', 'simulation');
}

async function seedDistance(id: string, millimeters: number, timestamp = time) {
  // Aquestes proves de llindars no afirmen que la ruta sintètica hagi recorregut tots aquests quilòmetres.
  await write(async (db) => {
    await db.runAsync('INSERT OR REPLACE INTO unlock_totals VALUES(?,?)', id, millimeters);
    await db.runAsync('INSERT OR REPLACE INTO unlock_dirty VALUES(?,?,NULL)', id, timestamp);
  }, 'simulation');
}

async function seedVisits(code: string, ids: string[], timestamp = time) {
  for (const id of ids) {
    const place = await getLandmark(id, code);
    if (!place?.dwell) throw new Error(`Invalid simulated visit: ${id}`);
    await write((db) => db.runAsync('INSERT OR IGNORE INTO poi_visits VALUES(?,?,?,?,?,?,?,1,?,1)', id, place.en, place.es,
      place.category, timestamp, timestamp, place.dwell, JSON.stringify(landmarkInfo(place).territories)), 'simulation');
  }
}

test('reads awards and distance from one snapshot even when another connection writes between queries', async () => {
  const id = 'group:IRL:CORK';
  await seedDistance(id, km);
  const writer = new sqlite.DatabaseSync(path.join(dir, 'terra-uncovered-simulation.db'));
  try {
    afterFirstAwardRead = () => {
      writer.exec('BEGIN IMMEDIATE');
      writer.prepare('UPDATE unlock_totals SET mm=? WHERE territory=?').run(50 * km, id);
      writer.prepare(`INSERT INTO unlock_awards(territory,kind,name_en,name_es,unlocked_at,method,rules_version,catalog_version,requirements)
        VALUES(?,'group','Cork','Cork',?,'traveler',2,1,'{}')`).run(id, time);
      writer.exec('COMMIT');
    };
    expect(await territorialProgress(id, 'simulation')).toMatchObject({ saved: null, mm: km });
    expect(await territorialProgress(id, 'simulation')).toMatchObject({ saved: { method: 'traveler' }, mm: 50 * km });
  } finally { afterFirstAwardRead = undefined; writer.close(); }
});

test('does not reuse territorial objectives after a package operation with the same visible status', async () => {
  const id = 'country:USA';
  const initial = await unlockDefinition(id);
  expect(initial).not.toBeNull();
  expect(await unlockDefinition(id)).toBe(initial);
  await removeDownloadedCatalog('USA', 'landmarks');
  expect(await unlockDefinition(id)).not.toBe(initial);
});

async function recordRoute(trip: number, a: Coordinate, b: Coordinate, start: number, step = 85) {
  const steps = Math.ceil(distanceMeters(a, b) / step);
  const positions: Fix[] = Array.from({ length: steps + 1 }, (_, index) => ({
    ...interpolateOnSphere(a, b, index / steps), timestamp: start + index * 5_000, accuracy: 5,
  }));
  await recordFixes(positions, 'foreground', trip, 'simulation', true);
  return start + steps * 5_000;
}

test('global search finds geometry, public references and personal markers without creating visits', async () => {
  await write((db) => db.runAsync("INSERT INTO markers(name,category,latitude,longitude,created_at) VALUES('Cork outing','favorite',?,?,?)",
    cork.latitude, cork.longitude, time), 'simulation');
  const result = await searchAtlas('Cork', 'simulation');
  expect(result.territories.some(({ country, en }) => country === 'IRL' && en.includes('Cork'))).toBe(true);
  expect(result.places.some(({ country, category }) => country === 'IRL' && category === 'city')).toBe(true);
  expect(result.markers.map(({ name }) => name)).toEqual(['Cork outing']);
  expect((await searchAtlas('Japan', 'simulation')).needsDetail).toBe(true);
  expect(await passportLedger('simulation')).toEqual([]);
});

test('abandons a catalog search before opening national packages if the query is superseded', async () => {
  const current = jest.fn().mockReturnValueOnce(true).mockReturnValue(false);
  expect(await searchAtlas('Cork', 'simulation', current)).toEqual({
    territories: [], places: [], markers: [], needsDetail: false, countryNames: new Map(), detailCountry: undefined,
  });
  expect(current).toHaveBeenCalledTimes(2);
});

test('passport deduplicates country presence and separates awards, capitals and landmarks', async () => {
  await write(async (db) => {
    await db.runAsync("INSERT INTO visited_places VALUES ('country','IRL','Ireland','Irlanda',?)", time);
    await db.runAsync("INSERT INTO geography_visits VALUES ('country:IRL',?,?,1)", time + 1000, time + 2000);
    await db.runAsync("INSERT INTO geography_visits VALUES ('country:JPN',?,?,1)", time + 2000, time + 3000);
    await db.runAsync(`INSERT INTO unlock_awards(territory,kind,name_en,name_es,unlocked_at,method,rules_version,catalog_version,requirements)
      VALUES('country:ESP','country','Spain','España',?,'all-zones',1,1,'{}')`, time + 3000);
  }, 'simulation');
  await seedVisits('IRL', ['place:IRL:Q1761', 'poi:Q3054294'], time + 4000);
  const stamps = await passportLedger('simulation');
  expect(countStamps(stamps)).toMatchObject({ countryVisit: 2, countryAward: 1, capital: 1, landmark: 1 });
  expect(await passportSummary('simulation')).toEqual({ counts: countStamps(stamps), awarded: ['country:ESP'] });
  const narrow = { from: time + 2500, to: time + 3500 };
  expect((await passportSummary('simulation', narrow)).counts).toEqual(countStamps(stamps, narrow));
  expect(countStamps(stamps, { from: time + 2500, to: time + 3500 })).toMatchObject({ countryVisit: 0, countryAward: 1 });
  expect(stamps.find(({ territory }) => territory === 'country:IRL')).toMatchObject({ kind: 'countryVisit', when: time });
  expect(stamps.find(({ kind }) => kind === 'capital')).toMatchObject({ country: 'IRL', continent: 'Europe' });
  expect(postcardCountries(stamps).ids.sort()).toEqual(['country:ESP', 'country:IRL', 'country:JPN']);
  const postcard = postcardCountries(stamps, time + 3000, time + 1000);
  expect(postcard).toEqual({ ids: ['country:JPN'], legacy: [] });
  expect((await loadRewardGeometry(postcard.ids, worldBounds, 2)).length).toBeGreaterThan(0);
});

test('keeps the original and latest passport dates and ignores impossible dates in a historical range', async () => {
  await write(async (db) => {
    await db.runAsync("INSERT INTO visited_places VALUES ('country','IRL','Ireland','Irlanda',?)", time);
    await db.runAsync("INSERT INTO geography_visits VALUES ('country:IRL',?,?,1)", time - 100, time + 500);
    await db.runAsync("INSERT INTO visited_places VALUES ('region','UNKNOWN','Recorded region','Región registrada',?)", 9e15);
  }, 'simulation');
  const stamps = await passportLedger('simulation');
  expect(stamps.find(({ key }) => key === 'country:IRL')).toMatchObject({ when: time - 100, last: time + 500 });
  expect(stampDates(stamps)).toEqual({ first: time - 100, last: time - 100 });
  expect((await passportSummary('simulation')).counts).toMatchObject({ countryVisit: 1, regionVisit: 1 });
  expect((await passportSummary('simulation', { from: 0, to: Infinity })).counts.regionVisit).toBe(0);
  expect(await passportLedger('real')).toEqual([]);
});

test('uses the installed set for Catalonia and labels worldwide capital coverage as partial', async () => {
  const { collectionPage } = require('../src/services/passportCollections') as typeof import('../src/services/passportCollections');
  const catalan = await collectionPage('catalanPlaces', 'simulation', [], 0);
  expect(catalan.coverage).toBe('catalog');
  expect(catalan.total).toBeGreaterThan(3);
  const capitals = await collectionPage('europeanCapitals', 'simulation', [], 0);
  expect(capitals).toMatchObject({ coverage: 'partial', visited: 0 });
  expect(capitals.total).toBeGreaterThan(10);
  await seedVisits('IRL', ['poi:Q3054294'], time);
  const historical = await collectionPage('historicalPlaces', 'simulation', [], 0);
  expect(historical.coverage).toBe('open');
  expect(historical.rows.length).toBeLessThanOrEqual(20);
});

test('validates goals at the SQLite boundary without modifying statistics or the real database', async () => {
  const { listGoals, saveGoal, removeGoal } = require('../src/database/atlasRepository') as typeof import('../src/database/atlasRepository');
  const original = 50_000.0001;
  await saveGoal('simulation', { period: 'day', metric: 'area', target: original });
  expect(await listGoals('simulation')).toEqual([{ period: 'day', metric: 'area', target: original }]);
  expect(() => saveGoal('simulation', { period: 'week', metric: 'trips', target: 3.5 })).toThrow();
  expect(() => saveGoal('simulation', { period: 'year' as never, metric: 'area', target: 1 })).toThrow();
  expect(await listGoals('real')).toEqual([]);
  await removeGoal('simulation', 'day');
  expect(await listGoals('simulation')).toEqual([]);
});

test('batches newly earned IDs and retains the original award dates on re-evaluation', async () => {
  const { saveEarnedAchievements } = require('../src/database/achievements') as typeof import('../src/database/achievements');
  await write(async (db) => {
    await db.runAsync('UPDATE statistics SET area=20000000,meters=25000 WHERE id=1');
    await saveEarnedAchievements(db, time);
    await saveEarnedAchievements(db, time + 1_000);
    const earned = await db.getAllAsync<{ id: string; unlocked_at: number }>('SELECT id,unlocked_at FROM achievements');
    expect(earned.find(({ id }) => id === 'fiveKmArea')?.unlocked_at).toBe(time);
    expect(new Set(earned.map(({ id }) => id)).size).toBe(earned.length);
    expect(earned.every(({ unlocked_at }) => unlocked_at === time)).toBe(true);
  }, 'simulation');
});

test('period, expedition and return summary read the same separately verified new distance', async () => {
  const scope = 'simulation';
  const trip = await tripAt();
  const end = await recordRoute(trip, cork, { latitude: 51.9001, longitude: -8.475 }, time + 1);
  await finishTrip(trip, scope);
  const closed = (await getFinishedTrip(trip, scope))!;
  expect((await expeditionDiscoveries(scope, { ...closed, endedAt: closed.endedAt! })).newMeters).toBeUndefined();
  await seedVisits('IRL', ['place:IRL:Q1761', 'poi:Q3054294'], time + 1);
  await write((db) => db.runAsync('INSERT INTO poi_events(place,discovered_at) SELECT place,first_at FROM poi_visits'), scope);
  while (await captureNewDistance(scope)) { /* Acabem de reduir els trams desats abans de comparar xifres. */ }
  const findings = await expeditionDiscoveries(scope, { ...closed, endedAt: closed.endedAt! });
  const after = await discoveriesAfter(scope, time, end + 1);
  expect(findings.newMeters).toBeGreaterThan(150);
  expect(findings.places).toEqual(expect.arrayContaining([
    expect.objectContaining({ place: 'place:IRL:Q1761', capital: 1 }),
    expect.objectContaining({ place: 'poi:Q3054294', capital: 0 }),
  ]));
  expect(after.newMeters).toBe(findings.newMeters);
  expect(after.area).toBeGreaterThan(0);
  const totals = await progressInPeriod(scope, new Date(time - 86_400_000), new Date(time + 86_400_000));
  expect(totals.newMeters).toBe(findings.newMeters);
  expect(totals.meters).toBeCloseTo(closed.meters, 2);
  expect(await discoveriesAfter(scope, end + 10_000, end + 20_000)).toEqual({ area: 0, newMeters: 0, awards: 0, places: 0 });
});

test('withholds ambiguous findings at a shared expedition boundary and awards only marginal XP', async () => {
  const scope = 'simulation';
  const { getTripRewards } = require('../src/database/atlasRepository') as typeof import('../src/database/atlasRepository');
  await write(async (db) => {
    await db.runAsync(`INSERT INTO trips(id,started_at,ended_at,mode,new_cells,area_cells,new_area) VALUES
      (1,?,?, 'foreground',1,1,400),(2,?,?, 'foreground',0,0,0)`, time, time + 10, time + 10, time + 20);
    await db.runAsync(`INSERT INTO cells(id, latitude, longitude, area, first_discovered_at) VALUES
      ('old',28,-15,900,NULL),('trip-one',28,-15,400,?),('later',28,-15,3000,?)`, time + 1, time + 30);
    await db.runAsync('UPDATE statistics SET area=4300 WHERE id=1');
    await db.runAsync('INSERT INTO achievements VALUES (?,?), (?,?)', 'boundary', time + 10, 'inside', time + 8);
    await db.runAsync(`INSERT INTO unlock_awards VALUES
      ('zone:IRL:MUNSTER','zone','Munster','Munster',?,'traveler',1,1,'{}',0)`, time + 10);
    await db.runAsync(`INSERT INTO territory_strokes VALUES (1,?,28,-15,40,28,-15.001,'test'),
      (2,?,28,-15,40,28,-15.001,'test')`, time + 10, time + 10);
    await db.runAsync("UPDATE unlock_distance SET trip=2,timestamp=?,millimeters=1000 WHERE id=1", time + 10);
    await db.runAsync("INSERT INTO unlock_lines(bucket,timestamp,from_lat,from_lon,to_lat,to_lon,mm) VALUES('123456789012345',?,28,-15,28,-15.001,1000)", time + 10);
  }, scope);
  for (const id of [1, 2]) {
    const closed = (await getFinishedTrip(id, scope))!;
    const trip = { ...closed, endedAt: closed.endedAt! };
    const findings = await expeditionDiscoveries(scope, trip);
    expect(findings).toMatchObject({ awards: [], newMeters: undefined });
    expect(await getTripRewards(trip, scope)).toEqual(id === 1 ? { badges: ['inside'], xp: 1 } : { badges: [], xp: 0 });
  }
  const old = (await getFinishedTrip(1, scope))!;
  expect((await getTripRewards({ ...old, endedAt: old.endedAt!, areaCells: 0 }, scope)).xp).toBeUndefined();
  expect(await (await database(scope)).getFirstAsync('SELECT territory FROM unlock_awards'))
    .toMatchObject({ territory: 'zone:IRL:MUNSTER' });
});

test('draws the real Irish country outline and never double-counts a zone inside an awarded country', async () => {
  const atlas = await countryPreview('IRL');
  expect(atlas?.filter(({ entry }) => entry.kind === 'zone')).toHaveLength(4);
  expect(atlas?.find(({ entry }) => entry.kind === 'country')?.geometry.type).toBe('MultiPolygon');
  const plain = await estimateRevealedArea(['country:IRL'], () => true);
  const withZone = await estimateRevealedArea(['country:IRL', 'zone:IRL:MUNSTER'], () => true);
  expect(plain).toBeGreaterThan(50_000 * 1_000_000);
  expect(withZone).toBe(plain);
  expect(await estimateRevealedArea(['region:XXX:missing'], () => true)).toBeUndefined();
});

test('Cork dwell, distinct local objectives and three Irish zones unlock Ireland without circular credit', async () => {
  await photoFixture('00-world-unknown', [2, 22, 0.6]);
  await photoFixture('01-cork-unknown', [-8.474, 51.898, 15.3]);
  const trip = await tripAt();
  const start = (await activeTrip('simulation'))!.startedAt + 1;
  const dwell = Array.from({ length: 19 }, (_, index) => ({ ...cork, timestamp: start + index * 10_000, accuracy: 5, speed: 0 }));
  await recordFixes(dwell, 'foreground', trip, 'simulation', true);
  await resolveSimulatedLandmarkSamples({ drain: true });
  await processUnlocks('simulation', true);
  expect((await territorialProgress('group:IRL:CORK', 'simulation'))?.landmarks.map(({ name }) => name)).toContain('English Market');
  const end = await recordRoute(trip, cork, { latitude: 51.9002, longitude: -8.4690 }, start + 185_000);
  await finishTrip(trip, 'simulation');
  await processUnlocks('simulation', true);
  await photoFixture('02-cork-tracks', [-8.4715, 51.8990, 15.3]);
  if (node.env.TERRA_ATLAS_VISUAL_FIXTURES) {
    const coastalTrip = await tripAt(end + 1_000);
    let start = end + 1_001;
    const coast = [cork, { latitude: 51.88, longitude: -8.495 }, { latitude: 51.855, longitude: -8.525 },
      { latitude: 51.783, longitude: -8.537 }, { latitude: 51.707, longitude: -8.525 }];
    for (let i = 1; i < coast.length; i++) start = 5000 + await recordRoute(coastalTrip, coast[i - 1], coast[i], start, 110);
    await finishTrip(coastalTrip, 'simulation');
    await processUnlocks('simulation', true);
    await photoFixture('03-kinsale-corridor', [-8.50, 51.795, 11.9]);
  }
  expect(await totalNewDistance('simulation')).toBeGreaterThan(200_000);
  const group = 'group:IRL:CORK';
  await seedVisits('IRL', ['place:IRL:Q36647'], end);
  await seedDistance(group, 25 * km, end);
  await processUnlocks('simulation', true);
  expect(await territorialProgress(group, 'simulation')).toMatchObject({ saved: { method: 'explorer' } });
  expect((await territorialProgress('zone:IRL:MUNSTER', 'simulation'))?.state).not.toBe('unlocked');
  await photoFixture('04-cork-group', [-8.39, 51.88, 8.2]);
  await photoFixture('05-cork-local', [-8.4715, 51.899, 16]);

  await seedDistance('zone:IRL:MUNSTER', 200 * km, end);
  await processUnlocks('simulation', true);
  await photoFixture('06-munster', [-8.78, 52.42, 6.35]);
  for (const id of ['LEINSTER', 'CONNACHT']) await seedDistance(`zone:IRL:${id}`, 200 * km, end);
  await processUnlocks('simulation', true);
  expect(await territorialProgress('country:IRL', 'simulation')).toMatchObject({ ownZones: 3, saved: null });
  await seedVisits('IRL', ['place:IRL:Q1761'], end + 1);
  await processUnlocks('simulation', true);
  const result = await territorialProgress('country:IRL', 'simulation');
  expect(result).toMatchObject({ saved: { method: 'zone-capital' }, ownZones: 3, percent: 100 });
  const inherited = await territorialProgress('zone:IRL:ULSTER', 'simulation');
  expect(inherited).toMatchObject({ saved: null, inherited: { name_en: 'Ireland' } });
  expect((await recentAwards('simulation')).filter(({ territory }) => territory === 'country:IRL')).toHaveLength(1);
  expect(await totalNewDistance('real')).toBe(0);
  await photoFixture('07-ireland', [-7.92, 53.45, 5.8]);
  await photoFixture('08-world-partial', [-4, 38, 1.7]);

  const contours = await loadRewardGeometry(['country:IRL'], { west: -11, east: -5, north: 56, south: 51 });
  expect(contours.length).toBeGreaterThan(0);
  expect(revealTerritories(initialFog, contours).tint?.features.length).toBeGreaterThan(0);
  expect(containsTerrain(contours, -6.2603, 53.3498)).toBe(true);
  expect(containsTerrain(contours, -5.93, 54.60)).toBe(false);
  const view = { west: -8.49, east: -8.46, north: 51.91, south: 51.89 };
  const terrain = discoveredTerrain(view, [], [{ from: null, radius: 40, to: cork }]);
  const { fog } = composePhysicalFog([{ region: { bounds: view }, terrain }]);
  const { tint, fog: final } = revealTerritories(fog, contours);
  const polygons = (source: typeof fog | undefined) => source?.features.map(({ geometry }) => geometry.coordinates) as typeof contours;
  expect(containsTerrain(polygons(tint), cork.longitude, cork.latitude)).toBe(false);
  expect(containsTerrain(polygons(final), cork.longitude, cork.latitude)).toBe(false);
  expect(containsTerrain(polygons(tint), -8.40, 51.90)).toBe(true);
  expect(await (await database('simulation')).getFirstAsync('PRAGMA quick_check')).toEqual({ quick_check: 'ok' });
});

test('Spanish capitals, landmarks and real subdivisions support Catalonia and the national thresholds', async () => {
  await photoFixture('09-catalonia-unknown', [1.43, 41.65, 7]);
  const trip = await tripAt();
  const reus = { latitude: 41.1557, longitude: 1.1069 };
  if (node.env.TERRA_ATLAS_VISUAL_FIXTURES) {
    await recordRoute(trip, reus, { latitude: 41.1549, longitude: 1.1114 }, time + 1, 12);
    await photoFixture('10-reus', [1.1093, 41.1553, 15.6]);
  }
  const tarragona = { latitude: 41.1173, longitude: 1.2445 };
  const end = await recordRoute(trip, reus, tarragona, time + 150_001, 118);
  const barcelona = { latitude: 41.4036, longitude: 2.1744 };
  await recordRoute(trip, barcelona, { latitude: 41.4060, longitude: 2.1765 }, end + 9_000_000);
  await finishTrip(trip, 'simulation');
  await processUnlocks('simulation', true);
  const physical = (await readExplorationProgress('simulation')).stats.meters;
  await photoFixture('11-catalonia-tracks', [1.17, 41.136, 12.8]);
  const newDistance = await totalNewDistance('simulation');
  expect(physical).toBeGreaterThan(9_000);
  expect(Math.abs(newDistance / 1000 - physical)).toBeLessThan(2);
  expect((await territorialProgress('region:ESP:CT', 'simulation'))?.mm).toBeGreaterThan(9 * km);
  expect((await territorialProgress('country:ESP', 'simulation'))?.mm).toBeLessThanOrEqual(newDistance);

  const region = await territorialProgress('region:ESP:CT', 'simulation');
  const first = region!.targets[0];
  const other = region!.targets.find(({ subdivision }) => subdivision && subdivision !== first.subdivision)!;
  const third = region!.targets.find(({ id }) => id !== first.id && id !== other.id)!;
  await seedVisits('ESP', [first.id, first.id, other.id, third.id]);
  await processUnlocks('simulation', true);
  expect(await territorialProgress('region:ESP:CT', 'simulation')).toMatchObject({ saved: { method: 'adventurer' } });

  await photoFixture('12-catalonia-award', [1.43, 41.65, 7]);
  const contours = await loadRewardGeometry(['region:ESP:CT'], { west: -1, east: 4, south: 40, north: 43 });
  expect(containsTerrain(contours, 2.17, 41.39)).toBe(true);
  expect(containsTerrain(contours, -0.88, 41.66)).toBe(false);
  const country = await territorialProgress('country:ESP', 'simulation');
  expect(country?.totalZones).toBe(8);
  for (const zone of country!.zones.slice(0, 6)) await seedDistance(zone.id, 250 * km);
  await processUnlocks('simulation', true);
  expect((await territorialProgress('country:ESP', 'simulation'))?.saved).toBeNull();
  await seedVisits('ESP', ['place:ESP:Q2807']);
  await processUnlocks('simulation', true);
  expect(await territorialProgress('country:ESP', 'simulation')).toMatchObject({ ownZones: 6, saved: { method: 'zone-capital' } });
  await photoFixture('13-spain', [-3.52, 39.52, 5.05]);
}, 120_000);

test('queries reward contours without changing persisted statistics or the geographic index', async () => {
  await recordRoute(await tripAt(), cork, { latitude: 51.898, longitude: -8.4735 }, time + 1, 12);
  const before = (await readExplorationProgress('simulation')).stats;
  const ids = ['group:IRL:CORK', 'zone:IRL:MUNSTER', 'country:IRL'];
  const view = { west: -8.49, east: -8.45, south: 51.88, north: 51.92 };
  const local = await loadRewardGeometry(ids, view, 15);
  const country = await loadRewardGeometry(['country:IRL'], view, 15);
  expect(local).toEqual(country);
  expect(containsTerrain(local, cork.longitude, cork.latitude)).toBe(true);
  expect((await readExplorationProgress('simulation')).stats).toEqual(before);
  expect(await recentAwards('simulation')).toHaveLength(0);
});

test.each(['group:IRL:CORK', 'region:ESP:CT'])('unlocks %s from three classified GPS stays', async (id) => {
  const country = id.split(':')[1];
  const progress = (await territorialProgress(id, 'simulation'))!;
  const first = progress.targets[0];
  const second = country === 'ESP' ? progress.targets.find(({ subdivision }) => subdivision && subdivision !== first.subdivision)! : progress.targets[1];
  const third = progress.targets.find((place) => place.id !== first.id && place.id !== second.id)!;
  for (const [index, place] of [first, second, third].entries()) {
    const when = time + index * 3_600_000;
    const trip = await tripAt(when);
    const fixes = Array.from({ length: Math.ceil(place.dwell / 15_000) + 2 }, (_, sample) => ({
      latitude: place.lat, longitude: place.lon, timestamp: when + 1 + sample * 15_000, accuracy: 4, speed: 0,
    }));
    await recordFixes(fixes, 'foreground', trip, 'simulation', true);
    await resolveSimulatedLandmarkSamples({ drain: true });
    await finishTrip(trip, 'simulation');
    await processUnlocks('simulation', true);
  }
  expect((await territorialProgress(id, 'simulation'))?.saved?.method).toBe('adventurer');
  expect((await readExplorationProgress('simulation')).stats.meters).toBe(0);
}, 120_000);

test('retains pending observations for a confirmed country with neither detailed package', async () => {
  installed.delete('USA');
  try {
    const trip = await tripAt();
    const point = { latitude: 40.7813, longitude: -73.9654, timestamp: time + 1, accuracy: 5 };
    await recordFixes([point], 'foreground', trip, 'simulation', true);
    await resolveSimulatedTerritories({ drain: true });
    await resolveSimulatedLandmarkSamples({ drain: true });
    await finishTrip(trip, 'simulation');
    const db = await database('simulation');
    expect(await db.getFirstAsync("SELECT country FROM geography_pending WHERE country='USA'")).toMatchObject({ country: 'USA' });
    expect(await db.getFirstAsync("SELECT country FROM poi_evidence WHERE country='USA'")).toMatchObject({ country: 'USA' });
    await photoFixture('16-5-usa', [-73.9654, 40.7813, 8.5]);
    installed.add('USA');
    invalidateGeographicLookup();
    await resolveSimulatedTerritories({ country: 'USA', drain: true });
    await resolveSimulatedLandmarkSamples({ country: 'USA', drain: true });
    expect(await db.getFirstAsync("SELECT country FROM geography_pending WHERE country='USA'")).toBeNull();
    expect(await db.getFirstAsync("SELECT country FROM poi_evidence WHERE country='USA'")).toBeNull();
  } finally { installed.add('USA'); invalidateGeographicLookup(); }
}, 120_000);

if (node.env.TERRA_ATLAS_BENCHMARK) test('measures the reward mask and catalog lookups on dense public datasets', async () => {
  const geo = new sqlite.DatabaseSync(path.resolve('assets/geography/world.db'), { readOnly: true });
  const places = new sqlite.DatabaseSync(path.resolve('assets/landmarks/world.db'), { readOnly: true });
  const names = (kind: string) => geo.prepare('SELECT id FROM preview WHERE id LIKE ? ORDER BY id').all(kind + ':%').map(({ id }) => String(id));
  const zoneIds = names('zone').slice(0, 50);
  const countryIds = names('country');
  const catalogPlaces = Number(places.prepare('SELECT count(*) AS n FROM places').get()?.n);
  geo.close();
  places.close();
  const { performance } = node.getBuiltinModule('node:perf_hooks') as typeof import('node:perf_hooks');
  const measure = async (ids: string[], windows: { west: number; east: number; south: number; north: number; zoom: number }[]) => {
    const times = [];
    let features = 0;
    let maxMemory = 0;
    for (const view of windows) {
      const start = performance.now();
      const area = await loadRewardGeometry(ids, view, view.zoom);
      const { fog } = revealTerritories(initialFog, area);
      features = Math.max(features, fog.features.length);
      times.push(Math.round(performance.now() - start));
      maxMemory = Math.max(maxMemory, Math.round(node.memoryUsage().rss / 1_048_576));
    }
    return { awards: ids.length, timesMs: times, features, rssMiB: maxMemory };
  };
  const world = { west: -180, east: 180, south: -85, north: 85, zoom: 1 };
  const europe = { west: -13, east: 23, south: 33, north: 60, zoom: 5 };
  const zones = await measure(zoneIds, [world, europe]);
  const national = await measure(countryIds, [world, europe]);
  const start = performance.now();
  const moves = await Promise.all(Array.from({ length: 24 }, (_, index) => visibleLandmarks({
    west: -15 + index, east: 3 + index, south: 37, north: 58,
  }, 6)));
  expect(national.awards).toBeGreaterThan(200);
  expect(catalogPlaces).toBeGreaterThan(1_000);
  expect(moves.some((items) => items.length > 0)).toBe(true);
  fs.writeFileSync(node.env.TERRA_ATLAS_BENCHMARK!, JSON.stringify({
    zones, national, catalogPlaces, landmarkViews: moves.length, maxReturned: Math.max(...moves.map((items) => items.length)),
    landmarkMs: Math.round(performance.now() - start),
  }, null, 2));
}, 120_000);

test('country replay attributes actual border pieces only once and reverse routes across different days stay visited', async () => {
  installed.delete('PRT');
  const trip = await tripAt();
  const a = { latitude: 42.002, longitude: -8.66 }, b = { latitude: 42.023, longitude: -8.66 };
  await recordRoute(trip, a, b, time + 1);
  await finishTrip(trip, 'simulation');
  await processUnlocks('simulation', true);
  const first = await totalNewDistance('simulation');
  const port = (await territorialProgress('country:PRT', 'simulation'))!.mm;
  const spain = (await territorialProgress('country:ESP', 'simulation'))!.mm;
  expect(port).toBeGreaterThan(100_000);
  expect(spain).toBeGreaterThan(100_000);
  expect(port + spain).toBeLessThan(first - 200_000);

  installed.add('PRT');
  invalidateGeographicLookup();
  await processUnlocks('simulation', true, 'PRT');
  await processUnlocks('simulation', true, 'PRT');
  expect((await territorialProgress('country:PRT', 'simulation'))?.mm).toBe(port);
  expect((await territorialProgress('country:ESP', 'simulation'))?.mm).toBe(spain);
  const tripTwo = await tripAt(time + 86_400_000);
  await recordRoute(tripTwo, b, a, time + 86_400_001, 80);
  await processUnlocks('simulation', true);
  await processUnlocks('simulation', true);
  expect(await totalNewDistance('simulation')).toBe(first);
}, 60_000);

test('Vatican has one zone, the US uses the actual catalog counts and a v9 migration preserves all evidence', async () => {
  const vat = await territorialProgress('country:VAT', 'simulation');
  expect(vat?.totalZones).toBe(1);
  await seedDistance(vat!.zones[0].id, 2 * km);
  await processUnlocks('simulation', true);
  expect(await territorialProgress('country:VAT', 'simulation')).toMatchObject({ saved: { method: 'all-zones' } });
  expect((await territorialProgress('country:USA', 'simulation'))?.totalZones).toBeGreaterThan(12);

  const db: SQLiteDatabase = await openDatabaseAsync('version9.db');
  try {
    await migrate(db, 9);
    await db.runAsync("INSERT INTO geography_visits VALUES('country:IRL',1,2,1)");
    await db.runAsync("INSERT INTO poi_visits VALUES('place:IRL:Q1761','Dublin','Dublín','city',1,2,600000,1,'[\"country:IRL\"]',1)");
    await migrate(db, 10);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 10 });
    expect(await db.getAllAsync('SELECT * FROM unlock_place_links')).toEqual([{ territory: 'country:IRL', place: 'place:IRL:Q1761' }]);
    expect(await db.getFirstAsync('SELECT millimeters FROM unlock_distance')).toEqual({ millimeters: 0 });
    expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM poi_visits')).toEqual({ count: 1 });
  } finally { await db.closeAsync(); }
});

test('confirms a catalogued stay and administrative presence from automatic GPS without a diary trip', async () => {
  const { queueGpsFixes, processGpsPage, setAutomaticCapture } = require('../src/database/gpsInbox') as typeof import('../src/database/gpsInbox');
  const { landmarkVisits } = require('../src/database/landmarkVisits') as typeof import('../src/database/landmarkVisits');
  const scope = 'simulation';
  const place = (await territorialProgress('group:IRL:CORK', scope))!.targets[0];
  await setAutomaticCapture(true, scope);
  const fixes = Array.from({ length: Math.ceil(place.dwell / 15_000) + 2 }, (_, index) => ({
    latitude: place.lat, longitude: place.lon, timestamp: time + 1 + index * 15_000, accuracy: 4, speed: 0,
  }));
  const last = fixes.at(-1)!.timestamp;
  await queueGpsFixes(fixes, 'background', last, undefined, scope);
  while ((await processGpsPage(scope))?.more) { /* Reutilitzem les pàgines que recuperaria la tasca nativa. */ }
  await Promise.all([resolveSimulatedTerritories({ drain: true }), resolveSimulatedLandmarkSamples({ drain: true })]);
  expect((await landmarkVisits([place.id], scope)).get(place.id)).toMatchObject({ visits: 1 });
  expect(await (await database(scope)).getFirstAsync("SELECT territory_id FROM geography_visits WHERE territory_id='country:IRL'"))
    .toEqual({ territory_id: 'country:IRL' });
  expect(await activeTrip(scope)).toBeNull();
  expect((await readExplorationProgress(scope)).stats).toMatchObject({ meters: 0, trips: 0, countries: 1 });
  expect(await queueGpsFixes(fixes, 'background', last + 1, undefined, scope)).toBe(false);
  await resolveSimulatedLandmarkSamples({ drain: true });
  expect((await landmarkVisits([place.id], scope)).get(place.id)?.visits).toBe(1);
  expect((await landmarkVisits([place.id], 'real')).size).toBe(0);
});

const benchmark = node.env.TERRA_UNLOCK_BENCHMARK === '1' ? test : test.skip;
benchmark('benchmarks indexed progress, valid fixes and historical replay on Windows', async () => {
  const output = [];
  const timings = async (samples: number, run: (index: number) => Promise<unknown>) => {
    const readings = [];
    for (let index = 0; index < samples; index++) {
      const started = performance.now();
      await run(index);
      readings.push(performance.now() - started);
    }
    readings.sort((a, b) => a - b);
    return { count: samples, medianMs: readings[Math.floor(samples / 2)], p95Ms: readings[Math.ceil(samples * .95) - 1] };
  };
  for (const entries of [100, 1_000, 10_000]) {
    await eraseProgress('simulation', true);
    const db = await database('simulation');
    await db.execAsync('VACUUM');
    const visitCount = Math.max(1_000, entries);
    const archivalStrokes = entries * 2;
    const beforeHeap = node.memoryUsage();
    await write(async (database) => {
      await database.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO unlock_totals SELECT 'region:LAB:'||i, i*10000 FROM n`, entries);
      await database.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO poi_visits SELECT 'poi:LAB:'||i, 'Lab', 'Lab', 'culture', i,i,180000,1,'["group:IRL:CORK"]',1 FROM n`, visitCount);
      await database.runAsync(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<?)
        INSERT INTO territory_strokes SELECT 1,i*1000,51.898,-8.474,40,51.898,-8.4747,'0000000000000000' FROM n`, archivalStrokes);
      await database.execAsync('INSERT INTO expedition_archive VALUES(1,NULL,0)');
    }, 'simulation');
    const evaluation = await timings(30, () => territorialProgress('group:IRL:CORK', 'simulation'));
    const spatial = await timings(12, (index) => {
      invalidateGeographicLookup();
      return locateTerritories({ ...cork, longitude: cork.longitude + index * .00015, accuracy: 22, timestamp: time });
    });
    const replay = await timings(1, () => processUnlocks('simulation', true));
    const trip = await tripAt();
    const fix = await timings(20, (index) => recordFixes([{
      latitude: 51.899, longitude: -8.48 + index * .00035, timestamp: time + 1 + index * 5_000, accuracy: 5,
    }], 'foreground', trip, 'simulation', true));
    const lookupAndCredit = await timings(8, async () => {
      await captureNewDistance('simulation');
      await attributeNewDistance('simulation');
    });
    const pageCount = (await db.getFirstAsync<{ page_count: number }>('PRAGMA page_count'))!.page_count;
    const pageSize = (await db.getFirstAsync<{ page_size: number }>('PRAGMA page_size'))!.page_size;
    const afterHeap = node.memoryUsage();
    output.push({ entries, visitCount, archivalStrokes, evaluation, replay, fix, spatial, lookupAndCredit,
      bytes: pageCount * pageSize, rssBefore: beforeHeap.rss, rssAfter: afterHeap.rss, heapAfter: afterHeap.heapUsed });
    expect(await db.getFirstAsync('PRAGMA quick_check')).toEqual({ quick_check: 'ok' });
  }
  console.log(JSON.stringify(output));
  if (node.env.TERRA_UNLOCK_REPORT) fs.writeFileSync(node.env.TERRA_UNLOCK_REPORT, JSON.stringify(output, null, 2));
}, 180_000);
