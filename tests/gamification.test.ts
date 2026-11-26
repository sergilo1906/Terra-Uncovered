// Prova els nivells, els polígons de visites, el calendari i la geometria del diari.
import { placesAt } from '../src/exploration/places';
import { journeyGeometry } from '../src/maps/journeyGeometry';
import { achievements, explorationLevel } from '../src/services/achievements';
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

test('uses ten area-only levels and 36 different cumulative achievements', () => {
  expect(explorationLevel(0)).toMatchObject({ xp: 0, number: 1 });
  expect(explorationLevel(315_860_000)).toMatchObject({ xp: 315, number: 2 });
  expect(explorationLevel(350_000_000)).toMatchObject({ xp: 350, number: 3 });
  expect(explorationLevel(250_000_000_000)).toMatchObject({ xp: 250_000, number: 10, progress: 1 });
  expect(new Set(achievements.map(({ id }) => id)).size).toBe(36);
  expect(new Set(achievements.map(({ metric }) => metric)).size).toBe(6);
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
