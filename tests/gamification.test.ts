// Prova els nivells, els polígons de visites, el calendari i la geometria del diari.
import { placesAt } from '../src/exploration/places';
import { journeyGeometry } from '../src/maps/journeyGeometry';
import { shareAtlasStyle } from '../src/maps/exportStyle';
import { achievementProgress, achievements, experienceForArea, explorationLevel, levels, validExperienceArea } from '../src/services/achievements';
import { formatSquareKilometers, goalUnitScale } from '../src/utils/format';
import { createRouteWriter, formatRoute } from '../src/services/routeFormats';
import { calendarIdentity, periodRange, splitByDay } from '../src/utils/calendar';
import { chartAreas, chartPeriods, chartValue } from '../src/utils/chartPeriods';
import { goalDraft, parseGoalTarget, validGoal } from '../src/utils/goals';
import { photoMimeType } from '../src/utils/photoFormat';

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

test('keeps all historical rank boundaries and leaves experience increasing beyond the highest rank', () => {
  expect([0, 999, 1000, 1999, 2000].map(experienceForArea)).toEqual([0, 0, 1, 1, 2]);
  expect(validExperienceArea(0)).toBe(true);
  expect(validExperienceArea(NaN)).toBe(false);
  for (const [index, level] of levels.entries()) {
    expect(explorationLevel(level.xp * 1_000)).toMatchObject({ number: index + 1, xp: level.xp });
    if (index > 0) expect(explorationLevel(level.xp * 1_000 - 1).number).toBe(index);
  }
  expect(explorationLevel(2_100_000_000)).toMatchObject({ xp: 2_100_000, number: 10, remaining: 0 });
  expect(explorationLevel(300_000)).toMatchObject({ number: 2, remaining: 200, progress: .5 });
});

test('separates invalid achievement metrics from a checked threshold', () => {
  for (const value of [-1, NaN, Infinity]) expect(achievementProgress(value, 3)).toBeUndefined();
  expect(achievementProgress(1, 0)).toBeUndefined();
  expect(achievementProgress(0, 3)).toBe(0);
  expect(achievementProgress(4, 3)).toBe(1);
});

test('accepts localized goal decimals and keeps the editor out of scientific notation', () => {
  expect(parseGoalTarget(' 1,25 ', 'meters', 'imperial')).toBeCloseTo(2_011.68);
  expect(parseGoalTarget('1.25', 'area', 'metric')).toBe(1_250_000);
  expect(parseGoalTarget('0.0000000001', 'area', 'imperial')).toBeGreaterThan(0);
  expect(parseGoalTarget('.5', 'meters', 'metric')).toBe(500);
  for (const text of ['-2', '1e8', '1,2.3', '1 000', '0', 'Infinity', '99999999999999999']) {
    expect(parseGoalTarget(text, 'meters', 'metric')).toBeUndefined();
  }
  expect(parseGoalTarget('1,5', 'trips', 'metric')).toBeUndefined();
  expect(goalDraft(50_000, 'area', 'imperial', 'es')).toMatch(/^0,\d+$/);
  expect(goalDraft(1e-20, 'area', 'imperial', 'en')).toMatch(/^0\.\d+$/);
  expect(validGoal({ period: 'year' as never, metric: 'trips', target: 2 })).toBe(false);
  expect(validGoal({ period: 'day', metric: 'unknown' as never, target: 2 })).toBe(false);
});

test('keeps half-open periods across the year and does not plot invalid measurements as zero', () => {
  const before = +new Date(2026, 11, 31, 23, 59, 59);
  const after = before + 1_000;
  expect(calendarIdentity(before)).not.toBe(calendarIdentity(after));
  expect(periodRange('year', before).end.getTime()).toBe(periodRange('year', after).start.getTime());
  const { start, end } = periodRange('month', before);
  const bins = chartPeriods('month', start, end);
  const points = chartAreas(bins, [{ day: '2026-12-01', area: 13 }, { day: '2026-12-08', area: -1 }, { day: '2027-01-01', area: 900 }]);
  expect(points.map(chartValue)).toEqual([13, undefined, 0, 0, 0]);
});

test('rejects invalid route points instead of exporting malformed GPX or GeoJSON', () => {
  const point = { latitude: 51.9, longitude: -8.5, timestamp: 1000, segment: 0 };
  for (const invalid of [{ latitude: NaN }, { latitude: 91 }, { longitude: 181 },
    { timestamp: Infinity }, { timestamp: 9e15 }, { segment: -1 }, { segment: 0.5 }]) {
    expect(() => formatRoute([{ ...point, ...invalid }], 'Atlas', 'gpx')).toThrow('Invalid route point.');
    expect(() => formatRoute([{ ...point, ...invalid }], 'Atlas', 'geojson')).toThrow('Invalid route point.');
  }
});

test('writes full route files across batches with precise polar positions and decimal GPX coordinates', () => {
  const points = [
    { latitude: 89, longitude: 179.9999, timestamp: 1000, segment: 0 },
    { latitude: 90, longitude: 180, timestamp: 2000, segment: 0 },
    { latitude: 89.9, longitude: -179, timestamp: 3000, segment: 0 },
    { latitude: 1.2e-8, longitude: -180, timestamp: 4000, segment: 12 },
  ];
  const title = 'Àtles & <Cim> 🌍' + 'x'.repeat(48);
  for (const format of ['gpx', 'geojson'] as const) {
    const writer = createRouteWriter(title, format);
    const file = writer.header + points.slice(0, 2).map(writer.point).join('')
      + points.slice(2).map(writer.point).join('') + writer.footer();
    expect(file).toBe(formatRoute(points, title, format));
    if (format === 'gpx') {
      expect(file).toContain('lat="90" lon="-180"');
      expect(file).toContain('lat="0.000000012" lon="-180"');
      expect(file.match(/<trkpt /g)).toHaveLength(4);
    } else {
      const { features } = JSON.parse(file);
      expect(features.at(-1)).toMatchObject({ properties: { name: title }, geometry: { type: 'Point', coordinates: [-180, 1.2e-8] } });
      expect(features[0].geometry.coordinates[0]).toEqual([179.9999, 89]);
      expect(features[1].geometry.coordinates).toContainEqual([-180, 90]);
    }
  }
});

test('recognizes the photo data format without changing the existing backup contents', () => {
  expect(photoMimeType('/9j/4AAQSkZJRg')).toBe('image/jpeg');
  expect(photoMimeType('iVBORw0KGgoAAAANSUhEUg')).toBe('image/png');
  expect(photoMimeType('not an image')).toBeUndefined();
});
