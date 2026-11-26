// Comprova que la màscara deixa veure només les cel·les descobertes.
import type { Position } from 'geojson';
import { cellToLatLng, latLngToCell } from 'h3-js';
import { H3_RESOLUTION } from '../src/exploration/config';
import { collection, type FogGeometry, initialFog, fogInRegion, fogOutsideRegions, revealedInRegions, worldBounds } from '../src/maps/fog';
import { readFogTiles } from '../src/maps/fogTiles';
import { fogPlan, spatialKey, tilesInBounds, type SpatialTile } from '../src/utils/spatialTiles';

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

function isFoggy(fog: FogGeometry, longitude: number, latitude: number) {
  return fog.features.some(({ geometry: { coordinates: [outer, ...holes] } }) =>
    ringContains(outer, longitude, latitude) && !holes.some((ring) => ringContains(ring, longitude, latitude)));
}

test('covers the world before the first observation', () => {
  const fog = initialFog;
  expect(isFoggy(fog, -15.43, 28.12)).toBe(true);
  expect(isFoggy(fog, 145, -38)).toBe(true);
});

test('uncovers the discovered cell but keeps its surroundings foggy', () => {
  const [longitude, latitude] = [-15.43, 28.12];
  const fog = collection(fogInRegion(worldBounds, [latLngToCell(latitude, longitude, H3_RESOLUTION)]));
  expect(isFoggy(fog, longitude, latitude)).toBe(false);
  expect(isFoggy(fog, longitude + 0.01, latitude)).toBe(true);
});

test('cuts the antimeridian without lifting fog across the world', () => {
  const cell = latLngToCell(1, 180, H3_RESOLUTION);
  const [latitude, longitude] = cellToLatLng(cell);
  const fog = collection(fogInRegion(worldBounds, [cell]));
  expect(isFoggy(fog, longitude, latitude)).toBe(false);
  expect(isFoggy(fog, 179.999999, 1)).toBe(false);
  expect(isFoggy(fog, -179.999999, 1)).toBe(false);
  expect(isFoggy(fog, 0, latitude)).toBe(true);
});

test('only reveals saved cells inside the loaded tile and retains fog everywhere else', () => {
  const [tile] = tilesInBounds({ west: -15.437, east: -15.4367, south: 28.125, north: 28.1252 }, 13);
  const cell = latLngToCell(28.1251, -15.4369, H3_RESOLUTION);
  const fog = collection([...fogOutsideRegions([tile.bounds]), ...fogInRegion(tile.bounds, [cell])]);
  expect(isFoggy(fog, -15.4369, 28.1251)).toBe(false);
  expect(isFoggy(fog, -15.432, 28.1251)).toBe(true);
  expect(isFoggy(fog, 179, 20)).toBe(true);
  const fade = revealedInRegions([{ bounds: tile.bounds, cells: [cell] }]);
  expect(isFoggy(fade, -15.4369, 28.1251)).toBe(true);
  expect(isFoggy(fade, -15.432, 28.1251)).toBe(false);
});

test('limits a wide or rotated viewport plan without materializing high-zoom world tiles', () => {
  expect(fogPlan(worldBounds, 20)).toHaveLength(16);
  const [tile] = tilesInBounds({ south: 84.9, north: 85.1, west: 179, east: 179.1 }, 5);
  expect(spatialKey({ latitude: 89.5, longitude: 179.05 }).startsWith(tile.key)).toBe(true);
});

test('samples an overflowing overview without opening unseen cells and keeps complete street data', async () => {
  const cell = latLngToCell(28.1251, -15.4369, H3_RESOLUTION);
  const [tile] = tilesInBounds({ west: -15.437, east: -15.4367, south: 28.125, north: 28.1252 }, 14);
  const load = jest.fn(async (region: SpatialTile, overview: boolean, limit: number) => ({
    ids: region.key === tile.key ? [cell] : [], overflow: !overview && limit < 1_000,
  }));
  const [overview] = await readFogTiles(tile, load, () => false, { splits: 14 }, false);
  expect(load).toHaveBeenLastCalledWith(tile, true, 384);
  const map = collection([...fogOutsideRegions([tile.bounds]), ...overview.features]);
  expect(isFoggy(map, -15.4369, 28.1251)).toBe(false);
  expect(isFoggy(map, -15.43, 28.126)).toBe(true);
  const [street] = await readFogTiles(tile, load, () => false, { splits: 14 }, true);
  expect(load).toHaveBeenLastCalledWith(tile, false, 1_600);
  expect(street.cells).toEqual([cell]);
});
