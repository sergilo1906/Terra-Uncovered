// Comprova l'estil cartogràfic i les operacions dels controls del mapa.
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { makeAtlasStyle, makeLocalAtlasStyle, offlineFogAnchor, onlineFogAnchor } from '../src/maps/atlasStyle';
import { worldLabelImages, worldLabelPositions } from '../src/maps/atlasWorld';
import { type AtlasArea, atlasScale, canReuseAtlasArea, degreesFromNorth, discoveryBounds, restoreViewport, saveableViewport,
  zoomStep } from '../src/maps/viewport';

test('validates both localized vector styles and the bundled world overview', () => {
  const spanish = makeAtlasStyle('es');
  const english = makeAtlasStyle('en');
  const localAtlas = makeLocalAtlasStyle();
  expect(JSON.stringify(localAtlas)).not.toMatch(/https?:\/\//);
  expect(validateStyleMin(spanish)).toEqual([]);
  expect(validateStyleMin(english)).toEqual([]);
  expect(validateStyleMin(localAtlas)).toEqual([]);
  const layers = spanish.layers.map(({ id }) => id);
  expect(layers.indexOf(onlineFogAnchor)).toBeGreaterThan(layers.indexOf('atlas-street-names'));
  expect(layers.indexOf(onlineFogAnchor)).toBeLessThan(layers.indexOf('atlas-country-borders'));
  const localOcean = localAtlas.layers.find(({ id }) => id === offlineFogAnchor);
  expect(localOcean).toMatchObject({ type: 'fill', source: 'ocean' });
  expect(localOcean?.maxzoom).toBeUndefined();
  expect(Object.values(localAtlas.sources).every(({ type }) => type === 'geojson')).toBe(true);
});

test('places the real relief and detailed labels under the fog and world references above it', () => {
  const style = makeAtlasStyle('es');
  const index = (id: string) => style.layers.findIndex((layer) => layer.id === id);
  const fog = index(onlineFogAnchor);
  expect(style.sources.relief).toMatchObject({ type: 'raster-dem', encoding: 'terrarium' });
  expect(fog).toBeGreaterThan(index('atlas-relief'));
  expect(fog).toBeGreaterThan(index('atlas-peaks'));
  expect(fog).toBeGreaterThan(index('atlas-points-of-interest'));
  expect(fog).toBeLessThan(index('atlas-unknown-ocean'));
  const zoom = (id: string) => style.layers[index(id)].minzoom ?? 0;
  expect(zoom('atlas-roads-main')).toBeLessThan(zoom('atlas-roads-regional'));
  expect(zoom('atlas-roads-regional')).toBeLessThan(zoom('atlas-roads-local'));
  expect(zoom('atlas-buildings')).toBeLessThan(zoom('atlas-street-names'));
});

test('ships offline atlas names in both languages for every public reference', () => {
  for (const { id } of worldLabelPositions) for (const lang of ['es', 'en']) {
    expect(worldLabelImages).toHaveProperty(`${lang}-${id}`);
  }
});

test('restores a saved viewpoint, normalizes wraparound, and ignores invalid preferences', () => {
  const saved = saveableViewport({ center: [183.42, 40.76], zoom: 12.75, bearing: 351 });
  expect(restoreViewport(saved)).toEqual({ center: [-176.58, 40.76], zoom: 12.75, bearing: -9 });
  expect(restoreViewport('[0,91,12,40]')).toBeUndefined();
  expect(restoreViewport('[0,0,-3,0]')).toBeUndefined();
  expect(restoreViewport('{')).toBeUndefined();
});

test('maps continuous zoom to the natural zoom limits', () => {
  expect(zoomStep(0.4, -1)).toBe(0);
  expect(zoomStep(11.2, 1)).toBe(12.2);
  expect(zoomStep(19.4, 1)).toBe(20);
});

test('keeps compass rotation signed near north and across a full turn', () => {
  expect(degreesFromNorth(350)).toBe(-10);
  expect(degreesFromNorth(-370)).toBe(-10);
  expect(degreesFromNorth(720)).toBe(0);
});

test('reports a metric scale that shrinks with zoom and with distance from the equator', () => {
  const street = atlasScale(0, 16);
  expect(street.meters).toBe(100);
  expect(street.width).toBeCloseTo(83.73, 1);
  expect(atlasScale(0, 17).meters).toBe(50);
  expect(atlasScale(60, 16).meters).toBe(50);
  expect(atlasScale(85, 20).width).toBeLessThanOrEqual(102);
});

test('pads the visible discoveries across the antimeridian', () => {
  const bounds = discoveryBounds({ zoom: 9, bounds: [179, 4, -179, 5] });
  expect(bounds.west).toBeLessThan(179);
  expect(bounds.east).toBeGreaterThan(181);
  expect(bounds.east - bounds.west).toBeLessThan(5);
});

test('refreshes the saved atlas area when the map gets wider or taller at the same camera position', () => {
  const portrait: AtlasArea = { center: [-8.499, 51.899], zoom: 15.75,
    bounds: { west: -8.503, east: -8.495, south: 51.890, north: 51.908 } };
  const landscape: AtlasArea = { ...portrait,
    bounds: { west: -8.508, east: -8.490, south: 51.895, north: 51.903 } };
  expect(canReuseAtlasArea(portrait, landscape)).toBe(false);
  expect(canReuseAtlasArea(landscape, portrait)).toBe(false);
  expect(canReuseAtlasArea(portrait, { ...portrait, center: [-8.4991, 51.8991] })).toBe(true);
});
