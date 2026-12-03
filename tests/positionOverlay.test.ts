// L'indicador visual comprova el rumb i representa l'error del GPS, al marge del descobriment.
import { destination } from '../src/exploration/sphere';
import { containsTerrain } from '../src/maps/fog';
import { accuracyCircle, courseFromFixes, validMapPosition } from '../src/maps/positionOverlay';
import type { Fix } from '../src/types/exploration';
import type { MultiPolygon } from 'polygon-clipping';

const origin: Fix = { latitude: 2, longitude: 179.9999, accuracy: 20, timestamp: 1 };

test('shows estimated accuracy on both sides of the antimeridian', () => {
  const geometry = accuracyCircle(origin);
  const terrain = geometry?.features.map(({ geometry }) => geometry.coordinates) as MultiPolygon;
  expect(terrain).toHaveLength(2);
  expect(containsTerrain(terrain, 179.99989, 2)).toBe(true);
  expect(containsTerrain(terrain, -179.99996, 2)).toBe(true);
  expect(containsTerrain(terrain, 0, 2)).toBe(false);
});

test('course requires recent movement beyond the errors of both readings', () => {
  const east = (meters: number, timestamp = 5001) => ({ ...origin, ...destination(origin, meters, Math.PI / 2), timestamp });
  expect(courseFromFixes(origin, east(45))).toBeCloseTo(90);
  expect(courseFromFixes(origin, east(15))).toBeUndefined();
  expect(courseFromFixes(origin, east(45, 50_000))).toBeUndefined();
  expect(courseFromFixes(origin, east(700))).toBeUndefined();
  expect(courseFromFixes(origin, { ...east(45), accuracy: 40 })).toBeUndefined();
});

test('rejects invalid coordinates, timestamps and accuracy before building a course or circle', () => {
  const next = { ...origin, ...destination(origin, 45, Math.PI / 2), timestamp: 5001 };
  for (const invalid of [{ latitude: NaN }, { latitude: 91 }, { longitude: Infinity }, { longitude: 181 },
    { accuracy: NaN }, { accuracy: -1 }, { accuracy: Infinity }]) {
    expect(courseFromFixes(origin, { ...next, ...invalid })).toBeUndefined();
    expect(courseFromFixes({ ...origin, ...invalid }, next)).toBeUndefined();
    expect(accuracyCircle({ ...origin, ...invalid })).toBeUndefined();
  }
  expect(courseFromFixes(origin, { ...next, timestamp: NaN })).toBeUndefined();
  expect(accuracyCircle({ ...origin, timestamp: -1 })).toBeUndefined();
  expect(validMapPosition({ ...origin, timestamp: 0 })).toBe(true);
  expect(validMapPosition({ ...origin, timestamp: 0.5 })).toBe(false);
  expect(validMapPosition({ ...origin, accuracy: null })).toBe(true);
});
