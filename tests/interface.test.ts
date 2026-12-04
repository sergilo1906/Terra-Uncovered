// Comprova el contrast de lectura i els períodes que alimenten el gràfic.
import { palette, progressPercent } from '../src/components/theme';
import { reducedMotionPreference } from '../src/components/reducedMotionPreference';
import { experience } from '../src/i18n/experience';
import { shareAtlasStyle } from '../src/maps/exportStyle';
import { defaultFilters, mapPreferences } from '../src/maps/mapPreferences';
import { resolveAtlasQuery } from '../src/services/useAtlasQuery';
import { periodRange } from '../src/utils/calendar';
import { chartAreas, chartBarHeight, chartPeriods, chartValue } from '../src/utils/chartPeriods';
import { discoveryPosition } from '../src/utils/discoveryPosition';
import { formatArea, formatDistance, formatKilometers } from '../src/utils/format';
import { mapRoutePlace, routeCountry, routeRecordId } from '../src/utils/routeParams';

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string) {
  const two = [luminance(foreground), luminance(background)];
  return (Math.max(...two) + 0.05) / (Math.min(...two) + 0.05);
}

test.each([
  [palette.cream, palette.coal], [palette.gold, palette.darkRaised], [palette.onDarkMuted, palette.coal],
  [palette.ink, palette.panel], [palette.muted, palette.panel], [palette.rust, palette.panel], [palette.cream, palette.rust],
  [palette.onDarkMuted, palette.leather], [palette.olive, palette.coal], [palette.error, palette.panel],
  [palette.ink, palette.pressedPaper], [palette.disabledInk, palette.disabledPaper],
  [palette.onDarkMuted, palette.disabledDark], [palette.cream, palette.rustPressed],
  [palette.warning, palette.panel], [palette.information, palette.panel], [palette.pending, palette.panel],
  [palette.muted, palette.background],
])('keeps body-text contrast above 4.5:1 for %s on %s', (foreground, background) => {
  expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
});

test.each([
  [palette.focus, palette.background], [palette.pauseLight, palette.coal], [palette.chartBar, palette.panel],
  [palette.moss, palette.background], [palette.gold, palette.leather], [palette.rust, palette.panel],
  [palette.controlBorder, palette.background], [palette.controlBorder, palette.pressedPaper],
])('keeps functional graphics above 3:1 for %s on %s', (foreground, background) => {
  expect(contrast(foreground, background)).toBeGreaterThanOrEqual(3);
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
    view: 'physical', filters: defaultFilters,
  });
  expect(mapPreferences('{"view":"territories","filters":{"physical":false,"frontiers":false}}')).toEqual({
    view: 'territories', filters: { ...defaultFilters, physical: false, frontiers: false },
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
  expect(progressPercent(0.999)).toBe(99);
  expect(progressPercent(1)).toBe(100);
  expect(progressPercent(1.2)).toBe(100);
  for (const invalid of [NaN, Infinity, -Infinity]) expect(progressPercent(invalid)).toBeUndefined();
});

test('keeps missing chart measurements distinct from zero and scales large finite measurements', () => {
  expect(chartValue(0)).toBe(0);
  for (const invalid of [-1, NaN, Infinity, undefined]) expect(chartValue(invalid)).toBeUndefined();
  expect(chartBarHeight(0, 0)).toBe(2);
  expect(chartBarHeight(Number.MAX_VALUE / 2, Number.MAX_VALUE)).toBe(40);
});

test('shares the system motion observer and ignores a late initial read after a live event', async () => {
  let resolve!: (value: boolean) => void;
  let emit!: (value: boolean) => void;
  const read = jest.fn(() => new Promise<boolean>((done) => { resolve = done; }));
  const remove = jest.fn();
  const listen = jest.fn((changed: (value: boolean) => void) => { emit = changed; return remove; });
  const preference = reducedMotionPreference(read, listen);
  const first = jest.fn();
  const second = jest.fn();
  const closeFirst = preference.subscribe(first);
  const closeSecond = preference.subscribe(second);
  expect(preference.snapshot()).toBe(true);
  emit(true);
  resolve(false);
  await Promise.resolve();
  expect(preference.snapshot()).toBe(true);
  emit(false);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(1);
  expect(listen).toHaveBeenCalledTimes(1);
  closeFirst();
  expect(remove).not.toHaveBeenCalled();
  closeSecond();
  expect(remove).toHaveBeenCalledTimes(1);
  emit(false);
  expect(preference.snapshot()).toBe(true);
});

test('handles synchronous and asynchronous screen query failures and a successful retry', async () => {
  const current = () => true;
  await expect(resolveAtlasQuery(() => { throw new Error('sync'); }, current)).resolves.toEqual({ failed: true });
  await expect(resolveAtlasQuery(async () => { throw new Error('async'); }, current)).resolves.toEqual({ failed: true });
  await expect(resolveAtlasQuery(async (isCurrent) => isCurrent() ? 42 : 0, current))
    .resolves.toEqual({ data: 42, failed: false });
});

test('discards a late query after the filter changes and leaves an inactive query unopened', async () => {
  let active = true;
  let resolve!: (value: string) => void;
  const old = resolveAtlasQuery(() => new Promise<string>((done) => { resolve = done; }), () => active);
  active = false;
  await expect(resolveAtlasQuery(async () => 'new filter', () => true))
    .resolves.toEqual({ data: 'new filter', failed: false });
  resolve('old filter');
  await expect(old).resolves.toBeUndefined();
  const load = jest.fn(async () => 'hidden');
  await expect(resolveAtlasQuery(load, () => false)).resolves.toBeUndefined();
  expect(load).not.toHaveBeenCalled();
});

test('accepts a precise zero coordinate and rejects ambiguous or empty route parameters', () => {
  const route = { placeLat: '0', placeLon: '-8.123', placeFocus: 'select', placeZoom: '8.5', markerId: '23' };
  expect(mapRoutePlace(route)).toMatchObject({ latitude: 0, longitude: -8.123, zoom: 8.5, markerId: 23 });
  for (const invalid of ['', ' ', '0x1', 'Infinity', '91', ['10']]) {
    expect(mapRoutePlace({ ...route, placeLat: invalid })).toBeUndefined();
  }
  expect(mapRoutePlace({ ...route, placeLon: '-181' })).toBeUndefined();
  expect(mapRoutePlace({ ...route, placeFocus: ['select'], markerId: '2' })).toBeUndefined();
  expect(routeRecordId('9007199254740993')).toBeUndefined();
  expect(routeRecordId('1e3')).toBeUndefined();
  expect(routeCountry('ESP')).toBe('ESP');
  expect(routeCountry(['ESP'])).toBeUndefined();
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
