// Comprova el contrast de lectura i els períodes que alimenten el gràfic.
import { palette, progressPercent } from '../src/components/theme';
import { experience } from '../src/i18n/experience';
import { shareAtlasStyle } from '../src/maps/exportStyle';
import { defaultFilters, mapPreferences } from '../src/maps/mapPreferences';
import { resolveAtlasQuery } from '../src/services/useAtlasQuery';
import { periodRange } from '../src/utils/calendar';
import { discoveryPosition } from '../src/utils/discoveryPosition';
import { chartAreas, chartPeriods } from '../src/utils/chartPeriods';
import { formatArea, formatDistance, formatKilometers } from '../src/utils/format';

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test.each([
  [palette.cream, palette.coal], [palette.gold, palette.darkRaised], [palette.onDarkMuted, palette.coal],
  [palette.ink, palette.panel], [palette.muted, palette.panel], [palette.rust, palette.panel], [palette.cream, palette.rust],
  [palette.onDarkMuted, palette.leather], [palette.olive, palette.coal], [palette.error, palette.panel],
])('keeps body-text contrast above 4.5:1 for %s on %s', (foreground, background) => {
  const two = [luminance(foreground), luminance(background)];
  expect((Math.max(...two) + 0.05) / (Math.min(...two) + 0.05)).toBeGreaterThanOrEqual(4.5);
});

test('offers the same four onboarding steps and navigation destinations in both languages', () => {
  expect(Object.keys(experience.es).sort()).toEqual(Object.keys(experience.en).sort());
  expect(experience.es.welcome).toHaveLength(4);
  expect(experience.en.welcome).toHaveLength(4);
  for (const key of ['map', 'discover', 'passport', 'progress'] as const) expect(experience.es[key]).not.toBe(experience.en[key]);
});

test('applies unit conversions only when formatting the stored values', () => {
  expect(formatKilometers(1_609.344, 'en', 'imperial')).toBe('1 mi');
  expect(formatArea(2_589_988.11, 'en', 'imperial')).toBe('1 mi²');
  expect(formatDistance(1_200, 'es')).toBe('1,2 km');
});

test('keeps map visibility preferences separate from the default exploration mode', () => {
  expect(mapPreferences('{invalid')).toEqual({ view: 'exploration', filters: defaultFilters });
  expect(mapPreferences('{"view":"physical","filters":{"physical":false,"capitals":"false"}}')).toEqual({
    view: 'physical', filters: { ...defaultFilters, physical: false },
  });
});

test('a region postcard contains public boundaries only and uses an offline style', () => {
  const style = shareAtlasStyle({ territory: [[[[1, 1], [2, 1], [2, 2], [1, 1]]]] });
  expect(Object.keys(style.sources).sort()).toEqual(['ocean', 'visitedCountries', 'world']);
  expect(JSON.stringify(style)).not.toMatch(/route|marker|glyphs|https:\/\//i);
  expect(style.layers.some(({ id }) => id === 'stamp-ink')).toBe(true);
});

test('uses seven local days for the daily chart and groups a leap month without including March', () => {
  const day = periodRange('day', new Date(2024, 1, 29, 13).getTime());
  const recent = chartPeriods('day', day.start, day.end);
  expect(recent).toHaveLength(7);
  expect(recent[0].from).toBe('2024-02-23');
  expect(recent[6].from).toBe('2024-02-29');
  const month = periodRange('month', new Date(2024, 1, 29, 13).getTime());
  const bins = chartPeriods('month', month.start, month.end);
  expect(chartAreas(bins, [{ day: '2024-02-01', area: 2 }, { day: '2024-02-08', area: 3 },
    { day: '2024-02-29', area: 4 }, { day: '2024-03-01', area: 100 }])).toEqual([2, 3, 0, 0, 4]);
});

test('normalizes finite progress without announcing unknown data as a real percentage', () => {
  expect(progressPercent(-0.2)).toBe(0);
  expect(progressPercent(0)).toBe(0);
  expect(progressPercent(0.456)).toBe(46);
  expect(progressPercent(1)).toBe(100);
  expect(progressPercent(1.2)).toBe(100);
  for (const invalid of [NaN, Infinity, -Infinity]) expect(progressPercent(invalid)).toBeUndefined();
});

test('handles synchronous and asynchronous screen query failures and a successful retry', async () => {
  const current = () => true;
  await expect(resolveAtlasQuery(() => { throw new Error('sync'); }, current)).resolves.toEqual({ failed: true });
  await expect(resolveAtlasQuery(async () => { throw new Error('async'); }, current)).resolves.toEqual({ failed: true });
  await expect(resolveAtlasQuery(async (isCurrent) => isCurrent() ? 42 : 0, current))
    .resolves.toEqual({ data: 42, failed: false });
});

test('uses the newest recent position for discovery without mixing simulation and real locations', () => {
  const now = 500_000;
  const manual = { latitude: 51.9, longitude: -8.5, accuracy: 10, timestamp: now - 20_000 };
  const newer = { ...manual, latitude: 52, timestamp: now - 1000 };
  const old = { ...manual, timestamp: now - 120_000 };
  expect(discoveryPosition('real', newer, manual, now)).toEqual(newer);
  expect(discoveryPosition('real', old, manual, now)).toEqual(manual);
  expect(discoveryPosition('real', newer, old, now)).toEqual(newer);
  expect(discoveryPosition('real', old, undefined, now)).toBeUndefined();
  expect(discoveryPosition('real', { ...newer, latitude: NaN }, undefined, now)).toBeUndefined();
  expect(discoveryPosition('real', { ...newer, timestamp: now + 3000 }, undefined, now)).toBeUndefined();
  expect(discoveryPosition('simulation', old, manual, now)).toEqual(old);
  expect(discoveryPosition('simulation', undefined, manual, now)).toBeUndefined();
});
