// Comprova el radi visual, les vores entre tessel·les i els descobriments antics.
import type { Position } from 'geojson';
import { cellToLatLng, gridDisk, latLngToCell } from 'h3-js';
import { EXPLORATION_RADIUS_METERS, FAST_GROUND_METERS, LEGACY_H3_RESOLUTION } from '../src/exploration/config';
import { fogQueryPadding, strokeTouchesTile } from '../src/database/fogCells';
import { destination } from '../src/exploration/sphere';
import { strokeKey, type SavedStroke } from '../src/exploration/territory';
import { collection, composePhysicalFog, discoveriesInPeriod, featuresFor, type FogGeometry, initialFog, fogInRegion, worldBounds } from '../src/maps/fog';
import { extendFogTile, readFogTiles } from '../src/maps/fogTiles';
import { discoveredTerrain, territoryEdges } from '../src/maps/territoryGeometry';
import { distanceMeters } from '../src/utils/geo';
import { fogPlan, spatialKey, tilesInBounds } from '../src/utils/spatialTiles';

function ringContains(ring: Position[], longitude: number, latitude: number) {
  let inside = false;
  for (let index = 0; index < ring.length - 1; index++) {
    const [aLng, aLat] = ring[index];
    const [bLng, bLat] = ring[index + 1];
    if ((aLat > latitude) !== (bLat > latitude) &&
      longitude < (bLng - aLng) * (latitude - aLat) / (bLat - aLat) + aLng) inside = !inside;
  }
  return inside;
}

function contains(fog: FogGeometry, longitude: number, latitude: number) {
  return fog.features.some(({ geometry: { coordinates: [outer, ...holes] } }) =>
    ringContains(outer, longitude, latitude) && !holes.some((ring) => ringContains(ring, longitude, latitude)));
}

const center = { latitude: 28.12611, longitude: -15.43675 };
const bounds = { west: -15.448, east: -15.42, north: 28.14, south: 28.12 };
const first: SavedStroke = { from: null, to: center, radius: 40, tripId: 1, timestamp: 1 };

test('invalidates the origin, middle and both sides of an antimeridian stroke', () => {
  const stroke = { from: { latitude: 1, longitude: 179.999 }, to: { latitude: 1, longitude: -179.999 }, radius: 40 };
  expect(strokeTouchesTile({ west: 179.998, east: 179.9992, south: .99, north: 1.01 }, stroke)).toBe(true);
  expect(strokeTouchesTile({ west: -180, east: -179.99999, south: .99, north: 1.01 }, stroke)).toBe(true);
  expect(strokeTouchesTile({ west: -150, east: -149, south: .99, north: 1.01 }, stroke)).toBe(false);
});

test('keeps the territory covered in a signal gap when rendering separate pages', async () => {
  const region = tilesInBounds({ west: center.longitude, east: center.longitude, north: center.latitude, south: center.latitude }, 12)[0];
  const second = { ...first, timestamp: 2, to: destination(center, 420, Math.PI / 2) };
  const step = jest.fn(async () => undefined);
  const result = await readFogTiles(region, { legacy: async () => ({ ids: [], overflow: false }),
    strokes: async function* () { yield [first]; yield [second]; }, yieldGeometry: step },
  () => false, { splits: 0 }, new Set(), new Map());
  const { fog } = composePhysicalFog(result);
  expect(step).toHaveBeenCalledTimes(2);
  expect(contains(fog, center.longitude, center.latitude)).toBe(false);
  expect(contains(fog, (center.longitude + second.to.longitude) / 2, center.latitude)).toBe(true);
});

test('includes fast ground strokes whose indexed endpoint is outside the visible tile', () => {
  const region = { west: -8.5, east: -8.49, south: 51.89, north: 51.90 };
  const padded = fogQueryPadding(region);
  const edge = { latitude: region.north, longitude: -8.495 };
  const endpoint = destination(edge, FAST_GROUND_METERS + EXPLORATION_RADIUS_METERS - 5, 0);
  expect(endpoint.latitude).toBeGreaterThan(region.north);
  expect(endpoint.latitude).toBeLessThanOrEqual(padded.north);
});

test('covers any location before the first observation', () => {
  expect(contains(initialFog, -15.43, 28.12)).toBe(true);
  expect(contains(initialFog, 145, -38)).toBe(true);
});

test('builds an irregular disk inside the physical radius rather than a cell boundary', () => {
  const terrain = discoveredTerrain(bounds, [], [first]);
  expect(terrain[0][0].length).toBeGreaterThan(30);
  const radii = terrain[0][0].map(([longitude, latitude]) => distanceMeters(center, { latitude, longitude }));
  expect(Math.min(...radii)).toBeGreaterThan(38);
  expect(Math.max(...radii)).toBeLessThan(40);
  expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.6);
  const fog = collection(fogInRegion(bounds, terrain));
  expect(contains(fog, center.longitude, center.latitude)).toBe(false);
  expect(contains(fog, center.longitude, center.latitude + 0.0004)).toBe(true);
});

test('merges a continuous path without opening the middle of a tunnel or a later jump', () => {
  const end = destination(center, 120, 0);
  const beyond = destination(center, 470, 0);
  const linked = { ...first, from: center, to: end, timestamp: 2 };
  const recovered = { ...first, to: beyond, timestamp: 3 };
  const terrain = discoveredTerrain(bounds, [], [first, linked, recovered]);
  expect(terrain).toHaveLength(2);
  const visible = collection(featuresFor(terrain));
  expect(contains(visible, center.longitude, center.latitude + 0.0006)).toBe(true);
  expect(contains(visible, center.longitude, center.latitude + 0.0025)).toBe(false);
});

test('rounds legacy cells and joins a dense group without exposing the surroundings', () => {
  const cells = gridDisk(latLngToCell(28.12611, -15.43675, LEGACY_H3_RESOLUTION), 25);
  const regions = tilesInBounds(bounds, 14);
  const { fog } = composePhysicalFog(regions.map((region) => ({ region, terrain: discoveredTerrain(region.bounds, cells, []) })));
  for (const offset of [-0.004, -0.002, 0, 0.002, 0.004]) expect(contains(fog, center.longitude + offset, center.latitude)).toBe(false);
  expect(contains(fog, 170, 25)).toBe(true);
  const [lat, lng] = cellToLatLng(cells[0]);
  const single = discoveredTerrain(bounds, [cells[0]], []);
  expect(single[0][0].length).toBeGreaterThan(7);
  expect(contains(collection(featuresFor(single)), lng, lat)).toBe(true);
});

test('joins physical holes across an internal block without drawing its edge', () => {
  const part = (west: number, east: number) => ({ ...bounds, west, east });
  const tiles = [part(bounds.west, center.longitude), part(center.longitude, bounds.east)]
    .map((bounds) => ({ region: { bounds }, terrain: discoveredTerrain(bounds, [], [first]) }));
  const { fog, edge } = composePhysicalFog(tiles);
  expect(edge.features).toHaveLength(1);
  expect(contains(fog, center.longitude, center.latitude)).toBe(false);
  expect(contains(fog, center.longitude, center.latitude + 0.001)).toBe(true);
});

test('period mask shows only newly revealed ground and keeps a repeated route covered', () => {
  const next = { ...first, from: center, to: destination(center, 110, 0), timestamp: 2 };
  const cover = (strokes: SavedStroke[]) => composePhysicalFog([{ region: { bounds }, terrain: discoveredTerrain(bounds, [], strokes) }]).fog;
  const prior = cover([first]);
  const now = cover([first, next]);
  const { fog } = discoveriesInPeriod(now, prior);
  expect(contains(fog, center.longitude, center.latitude)).toBe(true);
  expect(contains(fog, next.to.longitude, next.to.latitude)).toBe(false);
  expect(discoveriesInPeriod(prior, prior).fog).toEqual(initialFog);
});

test('clips the antimeridian without drawing a feather on either tile edge', () => {
  const to = { latitude: 1, longitude: 179.999995 };
  const stroke = { ...first, to };
  for (const [west, east] of [[179.99, 180], [-180, -179.99]]) {
    const part = { west, east, north: 1.01, south: 0.99 };
    const discovered = discoveredTerrain(part, [], [stroke]);
    const middle = west < 0 ? -179.9999 : 179.9999;
    expect(contains(collection(featuresFor(discovered)), middle, 1)).toBe(true);
    const lines = territoryEdges(part, discovered);
    expect(lines).toHaveLength(1);
    const edge = west < 0 ? -180 : 180;
    expect(lines[0].geometry.coordinates.slice(1).every(([lng], i) => lng !== edge || lines[0].geometry.coordinates[i][0] !== edge)).toBe(true);
  }
  expect(discoveredTerrain(bounds, [], [stroke])).toEqual([]);
  const toEast = { latitude: 1, longitude: 179.999 };
  const toWest = { latitude: 1, longitude: -179.999 };
  const world = collection(featuresFor(discoveredTerrain(worldBounds, [], [{ ...stroke, from: toEast, to: toWest }])));
  expect(contains(world, 179.9999, 1)).toBe(true);
  expect(contains(world, -179.9999, 1)).toBe(true);
  expect(contains(world, 0, 1)).toBe(false);
});

test('animates only the newly opened strip and leaves exact replays unchanged', async () => {
  const [tile] = tilesInBounds({ west: center.longitude, east: center.longitude, south: center.latitude, north: center.latitude }, 14);
  const load = { legacy: async () => ({ ids: [], overflow: false }), async *strokes() { yield [first]; } };
  const [initial] = await readFogTiles(tile, load, () => false, { splits: 10 }, new Set([strokeKey(first)]), new Map());
  expect(contains(collection(initial.reveal), center.longitude, center.latitude)).toBe(true);
  const repeat = extendFogTile(initial, [{ ...first, timestamp: 3 }]);
  expect(repeat.reveal).toEqual([]);
  const end = destination(center, 62, 0);
  const next = extendFogTile(initial, [{ ...first, from: center, to: end, timestamp: 4 }]);
  expect(contains(collection(next.reveal), center.longitude, center.latitude)).toBe(false);
  expect(contains(collection(next.reveal), end.longitude, end.latitude)).toBe(true);
});

test.each([150, 350])('incremental fog agrees with rebuilding the same %i m route across tiles', async (meters) => {
  const origin = { latitude: 78, longitude: 179.9997 };
  const start = { ...first, to: origin };
  const end = destination(origin, meters, Math.PI / 3);
  const stroke = { ...first, timestamp: 2, from: origin, to: end };
  const tiles = Array.from(new Map([origin, end].flatMap(({ latitude, longitude }) =>
    tilesInBounds({ west: longitude, east: longitude, north: latitude, south: latitude }, 15))
    .map((tile) => [tile.key, tile])).values());
  const load = (strokes: SavedStroke[]) => ({ legacy: async () => ({ ids: [], overflow: false }),
    async *strokes() { yield strokes; } });
  for (const tile of tiles) {
    const [base] = await readFogTiles(tile, load([start]), () => false, { splits: 1 }, new Set(), new Map());
    const [rebuilt] = await readFogTiles(tile, load([start, stroke]), () => false, { splits: 1 }, new Set(), new Map());
    const incremental = extendFogTile(base, [stroke], false);
    expect(incremental.reveal).toEqual([]);
    expect(containsTerrainSamples(incremental, rebuilt)).toBe(true);
  }

  function containsTerrainSamples(a: Parameters<typeof extendFogTile>[0], b: Parameters<typeof extendFogTile>[0]) {
    const old = composePhysicalFog([a]).fog, fresh = composePhysicalFog([b]).fog;
    for (const point of [origin, end, ...[0, 60, 120, 180, 240, 300].map((angle) => destination(end, 50, angle * Math.PI / 180))]) {
      if (contains(old, point.longitude, point.latitude) !== contains(fresh, point.longitude, point.latitude)) return false;
    }
    return true;
  }
});

test('bounds the viewport and does not turn an over-budget tile into a sampled mosaic', async () => {
  expect(fogPlan(worldBounds, 20)).toHaveLength(16);
  const [tile] = tilesInBounds({ south: 84.9, north: 85.1, west: 179, east: 179.1 }, 5);
  expect(spatialKey({ latitude: 89.5, longitude: 179.05 }).startsWith(tile.key)).toBe(true);
  const dense = { legacy: async () => ({ ids: [latLngToCell(85, 179, LEGACY_H3_RESOLUTION)], overflow: true }),
    async *strokes() { return; } };
  const [limited] = await readFogTiles(tile, dense, () => false, { splits: 0 }, new Set(), new Map());
  expect(limited.terrain).toEqual([]);
});
