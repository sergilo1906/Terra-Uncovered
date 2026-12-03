/// <reference types="node" />
// Executa el mateix lector SQLite i el mateix filtre GPS que fa servir el telèfon.
import { matchingParts, type BoundaryPart } from '../src/geography/contains';
import { invalidateGeographicLookup, locateTerritories } from '../src/geography/locate';

jest.mock('../src/geography/catalog', () => {
  const process = jest.requireActual<typeof import('node:process')>('node:process');
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
  const { resolve } = process.getBuiltinModule('node:path') as typeof import('node:path');
  const { readNearbyPolygons } = jest.requireActual<typeof import('../src/geography/spatial')>('../src/geography/spatial');
  const installed = new Set(['world', 'IRL', 'ESP']);
  const revisions = new Map<string, number>();
  return {
    installed,
    revisions,
    catalogRevision: (code: string) => revisions.get(code) ?? 0,
    packageStatus: (code: string) => installed.has(code) ? 'installed' : 'available',
    catalogCandidates: async (code: string, point: { latitude: number; longitude: number }, horizon: number) => {
      if (!installed.has(code)) return null;
      const db = new DatabaseSync(resolve('catalogs/geography', `${code}.db`), { readOnly: true });
      try {
        return await readNearbyPolygons({
          getAllAsync: async <T,>(sql: string, ...bindings: unknown[]) =>
            db.prepare(sql).all(...bindings.map(Number)) as T[],
        }, point, horizon);
      } finally { db.close(); }
    },
  };
});

const fix = (longitude: number, latitude: number, accuracy = 5) => ({ longitude, latitude, accuracy, timestamp: 1_000 });

beforeEach(() => invalidateGeographicLookup());

test('recognizes Cork City, its exploration group and Munster independently of the historic county', async () => {
  const city = await locateTerritories(fix(-8.4756, 51.8985));
  expect(city).toMatchObject({ status: 'confirmed', country: { id: 'country:IRL' }, continent: 'Europe' });
  const ids = city.territories.map(({ id }) => id);
  expect(ids).toEqual(expect.arrayContaining(['city:IRL:CO-CITY', 'group:IRL:CORK', 'zone:IRL:MUNSTER']));
  expect(ids).not.toContain('county:IRL:CO');
  const kinsale = await locateTerritories(fix(-8.5254, 51.7071));
  expect(kinsale.territories.map(({ id }) => id)).toContain('county:IRL:CO');
});

test('reports simultaneous Catalan territories and handles disputed ground without claiming certainty', async () => {
  const reus = await locateTerritories(fix(1.1087, 41.1498));
  expect(reus.territories.map(({ id }) => id)).toEqual(expect.arrayContaining([
    'municipality:ESP:43123', 'province:ESP:43', 'comarca:ESP:08', 'region:ESP:CT', 'zone:ESP:NORTHEAST',
  ]));
  const ceuta = await locateTerritories(fix(-5.3213, 35.8894));
  expect(ceuta).toMatchObject({ status: 'ambiguous', country: { id: 'country:ESP' }, ambiguousKinds: ['country'] });
  expect(ceuta.disputes).not.toHaveLength(0);
});

test('recognizes an offline country before the detailed pack is installed and loads detail when it arrives', async () => {
  const { installed } = jest.requireMock('../src/geography/catalog') as { installed: Set<string> };
  const belfast = await locateTerritories(fix(-5.9301, 54.5973));
  expect(belfast).toMatchObject({ status: 'missing-detail', country: { id: 'country:GBR' } });
  installed.add('GBR');
  try {
    const detail = await locateTerritories(fix(-5.9301, 54.5973));
    expect(detail.country?.id).toBe('country:GBR');
    expect(detail.territories.some(({ kind }) => kind === 'zone')).toBe(true);
  } finally { installed.delete('GBR'); }
  expect(await locateTerritories(fix(-5.9301, 54.5973))).toMatchObject({ status: 'missing-detail', territories: [] });
});

test('invalidates a confirmed answer when the detailed package is reinstalled with the same status', async () => {
  const { revisions } = jest.requireMock('../src/geography/catalog') as { revisions: Map<string, number> };
  const point = fix(-8.4756, 51.8985);
  const first = await locateTerritories(point);
  expect(first.status).toBe('confirmed');
  expect((await locateTerritories(point)).territories).toBe(first.territories);
  revisions.set('IRL', 1);
  try { expect((await locateTerritories(point)).territories).not.toBe(first.territories); }
  finally { revisions.delete('IRL'); }
});

test('returns an unknown ocean and an ambiguous coarse GPS fix', async () => {
  expect(await locateTerritories(fix(-140, 0))).toMatchObject({ status: 'unknown', territories: [] });
  expect(await locateTerritories(fix(2.1734, 41.3851, 90))).toMatchObject({ status: 'ambiguous', ambiguousKinds: ['accuracy'] });
});

test('recognizes Russian land on both sides of the real antimeridian', async () => {
  for (const longitude of [179.99, -179.99, 180, -180]) {
    expect(await locateTerritories(fix(longitude, 66))).toMatchObject({ country: { id: 'country:RUS' } });
  }
});

test('distinguishes the Pyrenean enclave and nearby countries using the published polygons', async () => {
  for (const [longitude, latitude, id] of [[1.98, 42.4643, 'ESP'], [1.5218, 42.5078, 'AND'],
    [2.7514, 42.4887, 'FRA'], [-9.1393, 38.7223, 'PRT']] as const) {
    expect(await locateTerritories(fix(longitude, latitude))).toMatchObject({ country: { id: `country:${id}` } });
  }
});

function rectangle(part: number, id: string, west: number, east: number): BoundaryPart {
  const values = [1, 5, west * 1e6, 0, east * 1e6, 0, east * 1e6, 2e6, west * 1e6, 2e6, west * 1e6, 0];
  const buffer = new ArrayBuffer(values.length * 4);
  const view = new DataView(buffer);
  values.forEach((value, index) => view.setInt32(index * 4, value, true));
  return { part, id, kind: 'country', west, east, rings: new Uint8Array(buffer) };
}

test('seam at the antimeridian is only skipped when both parts belong to the same territory', () => {
  const east = rectangle(1, 'country:TST', 179, 180);
  const west = rectangle(2, 'country:TST', -180, -179);
  const position = fix(180, 1);
  const continuous = matchingParts(position, [east, west], 60, 240);
  expect(continuous.inside).toContain(east.id);
  expect(continuous.uncertain.size).toBe(0);
  const border = matchingParts(position, [east, { ...west, id: 'country:OTHER' }], 60, 240);
  expect(border.uncertain).toContain('country');
});
