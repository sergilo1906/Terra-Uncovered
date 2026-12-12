// Prova el recentrat visual, la incertesa del GPS i la còpia del món més propera.
import { atlasCameraCenter, canFollowPosition, locationZoom } from '../src/maps/atlasCamera';
import { accuracyCircle, positionAppearance } from '../src/maps/positionOverlay';
import { MERCATOR_LIMIT } from '../src/utils/geo';

const fix = { longitude: 179.99, latitude: 51.9, accuracy: 18, timestamp: 11000 };

test('centers across the date line without a world-spanning animation', () => {
  expect(atlasCameraCenter({ longitude: -179.9, latitude: 51.9 }, 179.9)?.[0]).toBeCloseTo(180.1);
  expect(atlasCameraCenter({ longitude: 179.9, latitude: 51.9 }, -179.9)?.[0]).toBeCloseTo(-180.1);
});

test('rejects invalid coordinates and clamps a valid polar position to the projection', () => {
  expect(atlasCameraCenter({ longitude: 10, latitude: 90 }, 0)).toEqual([10, MERCATOR_LIMIT]);
  expect(atlasCameraCenter({ longitude: 10, latitude: -90 }, 0)).toEqual([10, -MERCATOR_LIMIT]);
  expect(atlasCameraCenter({ longitude: NaN, latitude: 20 }, 0)).toBeUndefined();
  expect(atlasCameraCenter({ longitude: 10, latitude: 91 }, 0)).toBeUndefined();
});

test('preserves street zoom for a precise fix and frames uncertainty at a broader scale', () => {
  expect(locationZoom(18, 18)).toBe(18);
  expect(locationZoom(18, 4)).toBe(15.75);
  expect(locationZoom(18, 18, true)).toBe(12);
  expect(locationZoom(18, 18, false, true)).toBe(14);
  expect(locationZoom(3_000, 18)).toBe(10);
  expect(locationZoom(null, 18)).toBe(10);
});

test('distinguishes location states and never follows approximate or remembered coordinates', () => {
  expect(positionAppearance(null, false, false)).toBe('unavailable');
  expect(positionAppearance(fix, false, false)).toBe('live');
  expect(positionAppearance(fix, true, true)).toBe('remembered');
  expect(positionAppearance(fix, false, true)).toBe('approximate');
  expect(positionAppearance({ ...fix, accuracy: 2_500 }, false, false)).toBe('approximate');
  expect(canFollowPosition(fix, false, false)).toBe(true);
  expect(canFollowPosition(fix, true, false)).toBe(false);
  expect(canFollowPosition(fix, false, true)).toBe(false);
  expect(canFollowPosition({ ...fix, latitude: NaN }, false, false)).toBe(false);
  expect(accuracyCircle({ ...fix, accuracy: 2_500 })?.features.length).toBe(2);
});
