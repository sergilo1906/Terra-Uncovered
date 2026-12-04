/// <reference types="node" />
// Consultem els catàlegs distribuïts amb SQLite i substituïm només el pont de fitxers i el progrés privat.
import { database } from '../src/database/database';
import { landmarkVisits } from '../src/database/landmarkVisits';
import * as catalogs from '../src/geography/catalog';
import { countryLandmarks, isVisitableLandmark, nearbyLandmarks, searchLandmarks } from '../src/landmarks/catalog';
import { outlineBounds } from '../src/maps/unlockGeometry';
import { discoverNearby, rankTerritoryGoals, searchAtlas, type TerritoryProgress } from '../src/services/discoverAtlas';
import { catalogMatchRank, catalogName } from '../src/utils/catalogNames';
import { radiusBounds } from '../src/utils/geo';

jest.mock('expo-file-system', () => {
  const asset = (file: string) => {
    const [, prefix, country] = /^(places-)?([A-Z0-9]{3}|world)-/.exec(file) ?? [];
    return `assets/${prefix ? 'landmarks' : 'geography'}/${country}.db`;
  };
  const node = jest.requireActual<typeof import('node:process')>('node:process');
  const fs = node.getBuiltinModule('node:fs') as typeof import('node:fs');
  return {
    Paths: { document: 'fixtures' },
    Directory: class { uri = 'fixtures'; exists = true; list() { return []; } },
    File: class {
      readonly path: string;
      constructor(_directory: unknown, filename: string) { this.path = asset(filename); }
      get exists() { return fs.existsSync(this.path); }
      get size() { return fs.statSync(this.path).size; }
    },
  };
});

jest.mock('expo-sqlite', () => {
  const node = jest.requireActual<typeof import('node:process')>('node:process');
  const { DatabaseSync } = node.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
  return {
    openDatabaseAsync: async (name: string) => {
      const [, prefix, country] = /^(places-)?([A-Z0-9]{3}|world)-/.exec(name) ?? [];
      const db = new DatabaseSync(`assets/${prefix ? 'landmarks' : 'geography'}/${country}.db`, { readOnly: true });
      return {
        execAsync: async (sql: string) => db.exec(sql),
        getAllAsync: async (sql: string, ...args: import('node:sqlite').SQLInputValue[]) => db.prepare(sql).all(...args),
        getFirstAsync: async (sql: string, ...args: import('node:sqlite').SQLInputValue[]) => db.prepare(sql).get(...args) ?? null,
        closeAsync: async () => db.close(),
      };
    },
  };
});

jest.mock('../src/database/database', () => ({ database: jest.fn() }));
jest.mock('../src/database/discoveryLedger', () => ({ territoryCandidates: async () => [] }));
jest.mock('../src/database/unlocks', () => ({ territorialProgress: async () => null }));
jest.mock('../src/database/landmarkVisits', () => ({ landmarkVisits: jest.fn(async () => new Map()) }));

const find = (name: string) => searchAtlas(name, 'real');
const position = { latitude: 51.8985, longitude: -8.4756, accuracy: 5, timestamp: Date.now() };

beforeEach(() => {
  jest.mocked(database).mockResolvedValue({ getAllAsync: async () => [] } as unknown as Awaited<ReturnType<typeof database>>);
});
afterEach(() => jest.restoreAllMocks());

test('opens every world country and follows published administrative and overlapping relationships', async () => {
  expect(await catalogs.worldCountries()).toHaveLength(258);
  const region = (await catalogs.territoryEntry('region:ESP:CT'))!;
  const children = await catalogs.territoryChildren(region, 'es');
  expect(children.map(({ id }) => id)).toEqual(expect.arrayContaining(['province:ESP:43', 'comarca:ESP:08']));
  const province = (await catalogs.territoryEntry('province:ESP:43'))!;
  const page = await catalogs.territoryChildren(province, 'es');
  const next = await catalogs.territoryChildren(province, 'es', catalogs.directoryPageSize);
  expect(page).toHaveLength(catalogs.directoryPageSize + 1);
  expect(next[0].id).toBe(page.at(-1)?.id);
  const cork = (await catalogs.territoryEntry('group:IRL:CORK'))!;
  expect((await catalogs.territoryChildren(cork, 'en')).map(({ id }) => id)).toEqual(['city:IRL:CO-CITY', 'county:IRL:CO']);
});

test.each(['Spain', 'ESPAÑA', 'espana'])('finds the country for %s', async (name) => {
  expect((await find(name)).territories[0].id).toBe('country:ESP');
});

test.each(['Catalonia', 'Cataluña', 'Catalunya'])('finds Catalonia using the original catalog for %s', async (name) => {
  expect((await find(name)).territories[0].id).toBe('region:ESP:CT');
});

test('ranks actual matches before limiting them and preserves distinct cities and provinces', async () => {
  expect((await find('reus')).territories[0].id).toBe('municipality:ESP:43123');
  expect((await find('tarragona')).territories.map(({ id }) => id)).toEqual(expect.arrayContaining(['municipality:ESP:43148', 'province:ESP:43']));
  expect((await find('Barcelona')).places.map(({ country }) => country)).toEqual(expect.arrayContaining(['ESP', 'VEN']));
  expect((await find('sao paulo')).places[0].name).toMatch(/São Paulo/);
  expect((await find('Munich')).places.some(({ id }) => id === 'place:DEU:Q1726')).toBe(true);
  expect(catalogName('  L’Hospitalet-de Llobregat  ')).toBe('l hospitalet de llobregat');
  expect(catalogMatchRank('a coruna', { name: 'A Coruña' })).toBe(1);
});

test('detects an uninstalled package without opening it or leaving the world index', async () => {
  const result = await find('Japan');
  expect(result).toMatchObject({ needsDetail: true, detailCountry: 'JPN' });
  expect(await catalogs.searchTerritories('Japan', 'JPN')).toEqual([]);
  expect(await find('a')).toMatchObject({ territories: [], places: [], markers: [] });
});

test('queries private markers in the selected database and leaves territory-only browsing independent', async () => {
  const marker = { id: 8, name: 'Café de campo', category: 'favorite', latitude: 51.9, longitude: -8.5 };
  const read = jest.fn().mockResolvedValue([marker]);
  jest.mocked(database).mockResolvedValue({ getAllAsync: read } as unknown as Awaited<ReturnType<typeof database>>);
  expect((await searchAtlas('cafe de campo', 'simulation')).markers).toEqual([marker]);
  expect(database).toHaveBeenLastCalledWith('simulation');
  expect(read.mock.calls[0][0]).toContain('FROM markers');
  expect((await searchAtlas('Spain', 'real', undefined, true)).markers).toEqual([]);
  expect(read).toHaveBeenCalledTimes(1);
});

test('stops opening packages after a search is superseded', async () => {
  const original = catalogs.searchTerritories;
  let current = true;
  let release!: () => void;
  let started!: () => void;
  const opened = new Promise<void>((done) => { started = done; });
  const wait = new Promise<void>((done) => { release = done; });
  jest.spyOn(catalogs, 'localCatalogs').mockReturnValue(['IRL', 'ESP', 'DEU', 'ITA', 'FRA']);
  const reads = jest.spyOn(catalogs, 'searchTerritories').mockImplementation(async (term, code) => {
    if (code === 'IRL') { started(); await wait; }
    return original(term, code);
  });
  const old = searchAtlas('cork', 'real', () => current);
  await opened;
  current = false;
  release();
  expect(await old).toMatchObject({ territories: [], places: [] });
  const codes = reads.mock.calls.map(([, code]) => code);
  expect(codes).toEqual([undefined, 'IRL', 'ESP', 'DEU']);
});

test('applies landmark eligibility and visit filters before limiting a country page', async () => {
  const blarney = (await searchLandmarks('blarney castle', 'IRL'))?.[0];
  expect(blarney).toMatchObject({ id: 'poi:Q881739', area_type: 'review-required' });
  expect(isVisitableLandmark(blarney!)).toBe(false);
  const cork = (await searchLandmarks('cork', 'IRL'))?.find(({ id }) => id === 'place:IRL:Q36647');
  expect(cork).toMatchObject({ access: 'city', area_type: 'urban-footprint' });
  expect(isVisitableLandmark(cork!)).toBe(true);
  const visited = await countryLandmarks('IRL', undefined, undefined, '', 0, 'visited', ['poi:Q3054294']);
  expect(visited.map(({ id }) => id)).toEqual(['poi:Q3054294']);
  expect(await countryLandmarks('IRL', undefined, undefined, 'blarney', 0, 'pending', [])).not.toContainEqual(blarney);
  expect((await countryLandmarks('IRL', undefined, undefined, 'blarney', 0, 'info', [])).map(({ id }) => id)).toContain(blarney?.id);
});

test('recommends actual nearby unvisited places using distance from the active scope', async () => {
  const nearby = await nearbyLandmarks(position, 25_000, 'IRL');
  expect(nearby.every(({ meters }) => meters <= 25_000)).toBe(true);
  expect(nearby.map(({ meters }) => meters)).toEqual(nearby.map(({ meters }) => meters).sort((a, b) => a - b));
  jest.mocked(landmarkVisits).mockResolvedValueOnce(new Map([['poi:Q3054294', {} as never]]));
  const visible = await discoverNearby('real', position);
  expect(visible.nation?.country).toBe('IRL');
  expect(visible.near.map(({ id }) => id)).not.toContain('poi:Q3054294');
  expect(visible.near.every(isVisitableLandmark)).toBe(true);
  expect(await discoverNearby('simulation')).toMatchObject({ near: [], regional: [], references: [] });
});

test('leaves revealed territories eligible for their own goals and excludes saved goals', () => {
  const goal = (id: string, percent: number, done = false) => ({
    entry: { id }, percent, nearest: 'explorer', saved: done ? {} : undefined, inherited: {},
  } as TerritoryProgress);
  expect(rankTerritoryGoals([goal('complete', 100, true), goal('revealed', 80), goal('local', 60), null])
    .map(({ entry }) => entry.id)).toEqual(['revealed', 'local']);
});

test('keeps geographic bounds narrow across the date line and searches every longitude at a pole', () => {
  expect(radiusBounds({ longitude: 179.99, latitude: 88 }, 25_000).east).toBeGreaterThan(180);
  const polar = radiusBounds({ longitude: 20, latitude: 89.99 }, 25_000);
  expect(polar.east - polar.west).toBe(360);
  expect(outlineBounds([[[[179, 60], [-179, 61], [179, 62], [179, 60]]]], 180)).toEqual([179, 60, 181, 62]);
});
