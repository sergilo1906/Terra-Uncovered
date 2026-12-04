// Prova els nivells, els polígons de visites, el calendari i la geometria del diari.
import { placesAt } from '../src/exploration/places';
import { journeyGeometry } from '../src/maps/journeyGeometry';
import { shareAtlasStyle } from '../src/maps/exportStyle';
import { achievements, experienceForArea, explorationLevel } from '../src/services/achievements';
import { formatSquareKilometers, goalUnitScale } from '../src/utils/format';
import { formatRoute } from '../src/services/routeFormats';
import { periodRange, splitByDay } from '../src/utils/calendar';

test('recognizes Madrid, Spain and Germany from local polygons and leaves an ocean position unclassified', () => {
  expect(placesAt({ longitude: -3.685297, latitude: 40.401972 })).toEqual([
    expect.objectContaining({ kind: 'country', id: 'ESP', nameEs: 'España' }),
    expect.objectContaining({ kind: 'city', nameEn: 'Madrid' }),
  ]);
  expect(placesAt({ longitude: 13.399603, latitude: 52.523764 })).toContainEqual(
    expect.objectContaining({ kind: 'country', id: 'DEU', nameEn: 'Germany' }),
  );
  expect(placesAt({ longitude: -40, latitude: 28 })).toEqual([]);
});

test('uses ten area-only levels and 52 different cumulative achievements', () => {
  expect(explorationLevel(0)).toMatchObject({ xp: 0, number: 1 });
  expect(explorationLevel(100_000)).toMatchObject({ xp: 100, number: 2 });
  expect(explorationLevel(500_000)).toMatchObject({ xp: 500, number: 3 });
  expect(explorationLevel(2_000_000_000)).toMatchObject({ xp: 2_000_000, number: 10, progress: 1 });
  expect(new Set(achievements.map(({ id }) => id)).size).toBe(52);
  expect(new Set(achievements.map(({ metric }) => metric)).size).toBe(10);
});

test('exports GPX and GeoJSON preserving GPS gaps, real latitude and escaped names', () => {
  const points = [
    { longitude: 179.9, latitude: 86, timestamp: 1, segment: 0 },
    { longitude: -179.9, latitude: 86, timestamp: 2, segment: 0 },
    { longitude: -179.8, latitude: 86, timestamp: 3, segment: 1 },
  ];
  const gpx = formatRoute(points, 'R&D <Atlas>', 'gpx');
  expect(gpx).toContain('<name>R&amp;D &lt;Atlas&gt;</name>');
  expect(gpx.match(/<trkseg>/g)).toHaveLength(2);
  expect(gpx).toContain('lat="86" lon="179.9"');
  expect(gpx).toContain('1970-01-01T00:00:00.003Z');
  const geojson = JSON.parse(formatRoute(points, 'R&D <Atlas>', 'geojson'));
  expect(geojson.features.map(({ geometry }: { geometry: { type: string } }) => geometry.type))
    .toEqual(['LineString', 'LineString', 'Point']);
  expect(geojson.features[0].geometry.coordinates[0]).toEqual([179.9, 86].map((value) => expect.closeTo(value)));
});

test('keeps only country outlines and local sources in the private postcard', () => {
  const places = placesAt({ latitude: 40.401972, longitude: -3.685297 }, true);
  expect(places).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'region' })]));
  const country = places.find(({ kind }) => kind === 'country')!;
  const style = shareAtlasStyle({ territory: [], legacyCountries: places });
  expect(style).toEqual(shareAtlasStyle({ territory: [], legacyCountries: [country] }));
  expect(Object.keys(style.sources)).toEqual(['world', 'ocean', 'visitedCountries']);
  expect(style.glyphs).toBeUndefined();
  expect(style.layers.some(({ type }) => type === 'symbol')).toBe(false);
});

test('uses Monday as the beginning of a week and splits a recorded interval at local midnight', () => {
  const now = new Date(2026, 10, 26, 12).getTime();
  expect(periodRange('week', now)).toMatchObject({ from: '2026-11-23', to: '2026-11-30' });
  expect(periodRange('month', now, -1)).toMatchObject({ from: '2026-10-01', to: '2026-11-01' });
  const midnight = new Date(2026, 10, 26).getTime();
  const slices: [string, number][] = [];
  splitByDay(midnight - 2_000, midnight + 1_000, (key, elapsed) => slices.push([key, elapsed]));
  expect(slices).toEqual([['2026-11-25', 2_000], ['2026-11-26', 1_000]]);
});

test('draws each track segment separately and splits a route across the antimeridian', () => {
  const { geometry, view } = journeyGeometry([
    { longitude: 179.9, latitude: 10, timestamp: 1, segment: 0 },
    { longitude: -179.9, latitude: 10, timestamp: 2, segment: 0 },
    { longitude: -179.8, latitude: 10, timestamp: 3, segment: 1 },
  ]);
  expect(geometry.features.map(({ geometry: route }) => route.type)).toEqual(['LineString', 'LineString', 'Point']);
  expect(geometry.features[0].geometry).toMatchObject({ coordinates: [expect.any(Array), [180, 10]] });
  expect(geometry.features[1].geometry).toMatchObject({ coordinates: [[-180, 10], expect.any(Array)] });
  expect(Math.abs(view.center[0])).toBeGreaterThan(179);
});

test('never promotes an invalid area to the legendary rank', () => {
  for (const area of [NaN, Infinity, -Infinity, -1]) {
    expect(experienceForArea(area)).toBe(0);
    expect(explorationLevel(area)).toMatchObject({ xp: 0, number: 1, progress: 0 });
  }
});
test('converts personal goal amounts without changing their stored SI units', () => {
  expect(goalUnitScale('meters', 'metric')).toBe(1000);
  expect(goalUnitScale('area', 'metric')).toBe(1000000);
  expect(goalUnitScale('meters', 'imperial')).toBe(1609.344);
  expect(goalUnitScale('area', 'imperial')).toBeCloseTo(2589988.110336, 6);
  expect(goalUnitScale('trips', 'imperial')).toBe(1);
  expect(formatSquareKilometers(goalUnitScale('area', 'imperial'), 'en', 'imperial')).toBe('1 mi²');
});

test('rejects invalid route points instead of exporting malformed GPX or GeoJSON', () => {
  const point = { latitude: 51.9, longitude: -8.5, timestamp: 1000, segment: 0 };
  for (const invalid of [{ latitude: NaN }, { latitude: 91 }, { longitude: 181 },
    { timestamp: Infinity }, { timestamp: 9e15 }, { segment: -1 }, { segment: 0.5 }]) {
    expect(() => formatRoute([{ ...point, ...invalid }], 'Atlas', 'gpx')).toThrow('Invalid route point.');
    expect(() => formatRoute([{ ...point, ...invalid }], 'Atlas', 'geojson')).toThrow('Invalid route point.');
  }
});
