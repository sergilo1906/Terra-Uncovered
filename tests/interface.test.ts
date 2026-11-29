// Comprova el contrast de lectura i els períodes que alimenten el gràfic.
import { palette } from '../src/components/theme';
import { periodRange } from '../src/utils/calendar';
import { chartAreas, chartPeriods } from '../src/utils/chartPeriods';

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test.each([
  [palette.cream, palette.coal], [palette.gold, palette.darkRaised], [palette.onDarkMuted, palette.coal],
  [palette.ink, palette.panel], [palette.muted, palette.panel], [palette.rust, palette.panel], [palette.cream, palette.rust],
])('keeps body-text contrast above 4.5:1 for %s on %s', (foreground, background) => {
  const two = [luminance(foreground), luminance(background)];
  expect((Math.max(...two) + 0.05) / (Math.min(...two) + 0.05)).toBeGreaterThanOrEqual(4.5);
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
