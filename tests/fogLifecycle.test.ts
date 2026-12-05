// Controla els torns d'espera per reproduir cancel·lacions sense esperar el dispositiu.
import { JSDOM } from 'jsdom';
import { act, createElement, type ReactElement } from 'react';
import type { SavedStroke } from '../src/exploration/territory';
import { composePhysicalFog, featuresFor } from '../src/maps/fog';
import { useFog, type FogUpdate } from '../src/maps/useFog';
import { useTerritoryFog } from '../src/maps/useTerritoryFog';
import { loadRewardGeometry, revealTerritories } from '../src/maps/unlockGeometry';
import { rectangle } from '../src/maps/territoryGeometry';

jest.mock('../src/database/database', () => ({
  database: () => Promise.resolve({ getAllAsync: () => Promise.resolve([{ territory: 'group:IRL:CORK' }]) }),
}));
jest.mock('../src/database/fogCells', () => ({
  readCellsForTile: () => Promise.resolve({ ids: [], overflow: false }),
  readStrokePages: () => [],
  strokeTouchesTile: () => true,
}));
jest.mock('../src/unlock/useUnlockRevision', () => ({ useUnlockRevision: () => 1 }));
jest.mock('../src/maps/unlockGeometry', () => ({
  loadRewardGeometry: jest.fn(), revealTerritories: jest.fn(),
}));
jest.mock('../src/maps/fog', () => {
  const actual = jest.requireActual<typeof import('../src/maps/fog')>('../src/maps/fog');
  return { ...actual, composePhysicalFog: jest.fn(actual.composePhysicalFog) };
});

const point = { longitude: -8.503, latitude: 51.9 };
const viewport = { west: point.longitude, east: point.longitude, south: point.latitude, north: point.latitude };
const stroke: SavedStroke = { tripId: 1, timestamp: 2, to: point, from: null, radius: 40 };
const empty: FogUpdate = { revision: 0, strokes: [] };
const discovery: FogUpdate = { revision: 1, strokes: [stroke] };
const idle = new Map<number, IdleRequestCallback>();
const browser = new JSDOM();
type Root = { render: (node: ReactElement) => void; unmount: () => void };
let root: Root;
let nextIdle = 0;
const oldWindow = globalThis.window;
const oldDocument = globalThis.document;
const oldRequest = globalThis.requestIdleCallback;
const oldCancel = globalThis.cancelIdleCallback;

beforeEach(() => {
  // El preset natiu de Jest ja defineix window. Li donem un DOM només mentre muntem els hooks.
  globalThis.window = browser.window as unknown as typeof window;
  globalThis.document = browser.window.document;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createRoot } = require('react-dom/client') as { createRoot: (element: Element) => Root };
  root = createRoot(browser.window.document.createElement('div'));
  globalThis.requestIdleCallback = (task) => { idle.set(++nextIdle, task); return nextIdle; };
  globalThis.cancelIdleCallback = (id) => { if (id != null) idle.delete(id); };
});

afterEach(async () => {
  await act(async () => root.unmount());
  idle.clear();
  globalThis.window = oldWindow;
  globalThis.document = oldDocument;
  globalThis.requestIdleCallback = oldRequest;
  globalThis.cancelIdleCallback = oldCancel;
  jest.clearAllMocks();
});

afterAll(() => browser.window.close());

async function idleTurn() {
  await act(async () => {
    for (const [id, task] of [...idle]) {
      if (idle.delete(id)) task({ didTimeout: false, timeRemaining: () => 20 });
    }
  });
}

test.each(['cancelled', 'failed'])('keeps new fog geometry and its reveal after a %s composition', async (outcome) => {
  let result!: ReturnType<typeof useFog>;
  function Map({ update, enabled }: { update: FogUpdate; enabled: boolean }) {
    result = useFog(viewport, 14, 'real', 0, update, undefined, enabled);
    return null;
  }
  const draw = (update: FogUpdate, enabled = true) => act(async () => root.render(createElement(Map, { update, enabled })));
  await draw(empty);
  while (idle.size) await idleTurn();
  expect(result.loaded).toBe(true);

  await draw(discovery);
  await idleTurn(); // Acaba la tessel·la i deixa pendent la composició.
  expect(result.reveal).toBeUndefined();
  if (outcome === 'cancelled') {
    await draw(discovery, false);
    await idleTurn();
    await draw(discovery);
  } else {
    jest.mocked(composePhysicalFog).mockImplementationOnce(() => { throw Error('geometry'); });
    await idleTurn();
    expect(result.failed).toBe(true);
    await act(async () => result.refresh());
  }
  while (idle.size) await idleTurn();
  expect(result.failed).toBe(false);
  expect(result.loaded).toBe(true);
  expect(result.reveal?.revision).toBe(1);
  expect(result.reveal?.geometry.features.length).toBeGreaterThan(0);
});

test('hides a territorial composition from another date or base and retries the current one', async () => {
  const area = [rectangle({ west: -9, south: 51, east: -8, north: 52 })];
  jest.mocked(loadRewardGeometry).mockImplementation(async () => [...area]);
  jest.mocked(revealTerritories).mockReturnValue({ fog: { type: 'FeatureCollection', features: [] }, tint: undefined });
  let result!: ReturnType<typeof useTerritoryFog>;
  const first = composePhysicalFog([]).fog;
  const next = { ...first, features: featuresFor(area) };
  function Map({ base, date }: { base: typeof first; date: number }) {
    result = useTerritoryFog(base, viewport, 9, 'real', 0, true, true, true, date);
    return null;
  }
  const draw = (base: typeof first, date: number) => act(async () => root.render(createElement(Map, { base, date })));
  await draw(first, 1_000);
  while (idle.size) await idleTurn();
  expect(result.area).toEqual(area);

  await draw(next, 2_000);
  expect(result.fog).toBe(next);
  expect(result.area).toBeUndefined();
  jest.mocked(revealTerritories).mockImplementationOnce(() => { throw Error('geometry'); });
  while (idle.size) await idleTurn();
  expect(result.fog).toBe(next);
  expect(result.failed).toBe(true);
  await act(async () => result.refresh());
  while (idle.size) await idleTurn();
  expect(result.failed).toBe(false);
  expect(result.area).toEqual(area);
});
