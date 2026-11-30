// Comprova la selecció de recursos i que l'estil regional no consulta fonts remotes.
import { makeRegionalAtlasStyle } from '../src/maps/atlasStyle';
import { boundsContain, mbtilesRow, offlineTileKey, openFreeMapRevision, planOfflineTiles, readOfflineBounds } from '../src/maps/offlineRegion';

const cork = { west: -8.48, east: -8.46, south: 51.89, north: 51.90 };

test('plans bounded OpenFreeMap tiles and converts their row numbers to MBTiles', () => {
  const tiles = planOfflineTiles(cork, 14)!;
  expect(tiles[0]).toEqual({ z: 0, x: 0, y: 0 });
  expect(tiles.every(({ z, x, y }) => x >= 0 && y >= 0 && x < 2 ** z && y < 2 ** z)).toBe(true);
  expect(new Set(tiles.map(offlineTileKey)).size).toBe(tiles.length);
  expect(mbtilesRow({ z: 4, x: 3, y: 5 })).toBe(10);
  expect(planOfflineTiles({ west: -180, east: 180, south: -85, north: 85 }, 14)).toBeNull();
  expect(planOfflineTiles({ ...cork, east: -9 }, 12)).toBeNull();
  expect(planOfflineTiles(cork, 15)).toBeNull();
  expect(readOfflineBounds('null')).toBeUndefined();
  expect(readOfflineBounds(JSON.stringify(cork))).toEqual(cork);
  expect(boundsContain(cork, [-8.47, 51.895])).toBe(true);
});

test('pins the provider edition and creates an offline-only style at a local archive', () => {
  const pattern = '/planet/20261122_124456_pt/{z}/{x}/{y}.pbf';
  expect(openFreeMapRevision('https://tiles.openfreemap.org' + pattern)).toBe('20261122_124456_pt');
  expect(openFreeMapRevision('https://unknown.test' + pattern)).toBeUndefined();
  expect(openFreeMapRevision('https://tiles.openfreemap.org/planet/latest/{z}/{x}/{y}.pbf')).toBeUndefined();
  const style = makeRegionalAtlasStyle('es', 'file:///regional/area.mbtiles');
  expect(style.sources.openfreemap).toMatchObject({ url: 'mbtiles:///regional/area.mbtiles', type: 'vector' });
  expect(style.sources.relief).toBeUndefined();
  expect(style.glyphs).toBeUndefined();
  expect(style.layers.every((layer) => layer.type !== 'symbol')).toBe(true);
  expect(style.layers.some(({ id }) => id === 'atlas-world-water')).toBe(true);
});
