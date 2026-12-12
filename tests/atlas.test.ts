// Comprova l'estil cartogràfic i les operacions dels controls del mapa.
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { atlasBoundaries, atlasReferenceLabels, atlasDetailedLabels, atlasInkAnchor, atlasReferenceAnchor,
  makeAtlasStyle, makeLocalAtlasStyle, makeRegionalAtlasStyle, offlineFogAnchor, onlineFogAnchor } from '../src/maps/atlasStyle';
import { worldLabelBand, worldLabelImages, worldLabelPositions } from '../src/maps/atlasWorld';
import { type AtlasArea, atlasScale, canReuseAtlasArea, degreesFromNorth, discoveryBounds, flatMapBounds, restoreViewport, saveableViewport,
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

test('places broad relief and essential geography above the fog and detail below it', () => {
  const style = makeAtlasStyle('es');
  const index = (id: string) => style.layers.findIndex((layer) => layer.id === id);
  const fog = index(onlineFogAnchor);
  expect(style.sources.relief).toMatchObject({ type: 'raster-dem', encoding: 'terrarium' });
  expect(index('atlas-relief')).toBeGreaterThan(fog);
  expect(index('atlas-relief')).toBeLessThan(index('atlas-unknown-ocean'));
  expect(index('atlas-capital-names')).toBeGreaterThan(fog);
  expect(index('atlas-region-names')).toBeGreaterThan(fog);
  expect(fog).toBeGreaterThan(index('atlas-cities'));
  expect(fog).toBeGreaterThan(index('atlas-buildings'));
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
  expect([0, 2.59, 2.6, 4.49, 4.5, 20].map(worldLabelBand)).toEqual([
    'world', 'world', 'ocean', 'ocean', 'hidden', 'hidden',
  ]);
});

test('switches language and frontiers through layers and keeps the physical mask between the named anchors', () => {
  const managed = makeAtlasStyle('en', true);
  expect(managed).toEqual(makeAtlasStyle('es', true));
  const layers = managed.layers.map(({ id }) => id);
  expect(layers.indexOf(atlasInkAnchor)).toBeLessThan(layers.indexOf(onlineFogAnchor));
  expect(layers.indexOf(atlasReferenceAnchor)).toBeGreaterThan(layers.indexOf(onlineFogAnchor));
  const detail = atlasDetailedLabels('es');
  const borders = atlasBoundaries(false);
  expect(layers).not.toContain(detail[0].id);
  expect(layers).not.toContain(borders[0].id);
  const displayed = [...managed.layers];
  displayed.splice(layers.indexOf(atlasReferenceAnchor), 0, ...borders, ...atlasReferenceLabels('es'));
  displayed.splice(layers.indexOf(atlasInkAnchor), 0, ...detail);
  expect(validateStyleMin({ ...managed, layers: displayed })).toEqual([]);
  expect(managed.layers.find(({ id }) => id === 'atlas-unknown-ocean')?.maxzoom).toBeUndefined();
  const lastWorldBorder = borders.find(({ id }) => id === 'atlas-world-engraving')?.maxzoom ?? 0;
  const firstVectorBorder = borders.find(({ id }) => id === 'atlas-country-borders')?.minzoom ?? 0;
  expect(lastWorldBorder).toBeGreaterThan(firstVectorBorder);
  expect(managed.glyphs).toMatch(/^https:\/\/tiles\.openfreemap\.org\//);
});

test('keeps installed region detail and fog available without a network source', () => {
  const localRegion = makeRegionalAtlasStyle('es', 'file:///local/region.mbtiles');
  expect(JSON.stringify(localRegion)).not.toMatch(/https?:\/\//);
  expect(localRegion.glyphs).toBeUndefined();
  expect(localRegion.sources.relief).toBeUndefined();
  expect(localRegion.sources.openfreemap).toMatchObject({ url: 'mbtiles:///local/region.mbtiles' });
  expect(localRegion.layers.some(({ id }) => id === onlineFogAnchor)).toBe(true);
  expect(localRegion.layers.some(({ id }) => id === 'atlas-buildings')).toBe(true);
  expect(localRegion.layers.every(({ type }) => type !== 'symbol' && type !== 'hillshade')).toBe(true);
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
  expect(atlasScale(85.1, 21)).toEqual(atlasScale(85.05112878, 20));
  expect(atlasScale(30, 12, 0)).toEqual({ meters: 0, width: 0 });
  expect(atlasScale(NaN, 12)).toEqual({ meters: 0, width: 0 });
  expect(atlasScale(37, Infinity)).toEqual({ meters: 0, width: 0 });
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

test('projects flat view bounds on resize and rotates the extent with the camera', () => {
  const camera = { center: [0, 0] as [number, number], zoom: 2, bearing: 0 };
  const portrait = flatMapBounds(camera, { width: 256, height: 512 });
  const landscape = flatMapBounds(camera, { width: 512, height: 256 });
  const rotated = flatMapBounds({ ...camera, bearing: 90 }, { width: 256, height: 512 });
  expect(portrait[0]).toBe(-22.5);
  expect(landscape[2]).toBe(45);
  expect(portrait[3]).toBeGreaterThan(landscape[3]);
  expect(rotated[2]).toBeCloseTo(landscape[2], 8);
  expect(rotated[3]).toBeCloseTo(landscape[3], 8);
});

test('keeps projected bounds contiguous at the antimeridian and inside the Mercator poles', () => {
  const bounds = flatMapBounds({ center: [179, 84], zoom: 3, bearing: -37 }, { width: 420, height: 790 });
  expect(bounds[0]).toBeLessThan(179);
  expect(bounds[2]).toBeGreaterThan(180);
  expect(bounds[3]).toBeCloseTo(85.05112878, 7);
  expect(discoveryBounds({ bounds, zoom: 3 }).east - bounds[0]).toBeLessThan(360);
});
