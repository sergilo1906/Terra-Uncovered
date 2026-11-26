// Comprova l'estil cartogràfic i les operacions dels controls del mapa.
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { localAtlas, makeAtlasStyle, offlineFogAnchor, onlineFogAnchor } from '../src/maps/atlasStyle';
import { atlasScale, degreesFromNorth, discoveryBounds, zoomStep } from '../src/maps/viewport';

test('validates both localized vector styles and the bundled world overview', () => {
  const spanish = makeAtlasStyle('es');
  const english = makeAtlasStyle('en');
  expect(validateStyleMin(spanish)).toEqual([]);
  expect(validateStyleMin(english)).toEqual([]);
  expect(validateStyleMin(localAtlas)).toEqual([]);
  const layers = spanish.layers.map(({ id }) => id);
  expect(layers.indexOf(onlineFogAnchor)).toBeGreaterThan(layers.indexOf('atlas-street-names'));
  expect(layers.indexOf(onlineFogAnchor)).toBeLessThan(layers.indexOf('atlas-country-borders'));
  expect(localAtlas.layers.some(({ id }) => id === offlineFogAnchor)).toBe(true);
  expect(Object.values(localAtlas.sources).every(({ type }) => type === 'geojson')).toBe(true);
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
