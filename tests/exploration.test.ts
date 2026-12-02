// Prova la validació GPS, el radi de descobriment i els talls de senyal.
import { cellToBoundary, cellToLatLng, getPentagons, getResolution, gridDisk, latLngToCell } from 'h3-js';
import { EXPLORATION_RADIUS_METERS, H3_RESOLUTION, MAX_GPS_ACCURACY_METERS, MAX_SIGNAL_GAP_MS } from '../src/exploration/config';
import { exploreFix as discover } from '../src/exploration/engine';
import { cellsWithinRadius, describeCell } from '../src/exploration/footprint';
import { destination, distanceToEdge, interpolateOnSphere, unitVector } from '../src/exploration/sphere';
import type { Fix } from '../src/types/exploration';
import { distanceMeters, EARTH_RADIUS_METERS } from '../src/utils/geo';

const initial: Fix = { latitude: 28.125, longitude: -15.437, accuracy: 8, timestamp: 10_000 };
const rad = Math.PI / 180;
const sampleRadius = 40;
const exploreFix = (anchor: Fix | null, fix: Fix) => discover(anchor, fix, anchor, MAX_SIGNAL_GAP_MS, sampleRadius);

test('cached boundaries credit the same full cells on islands, the antimeridian and near the poles', () => {
  const [latitude, longitude] = cellToLatLng(getPentagons(H3_RESOLUTION)[0]);
  for (const point of [initial, { latitude, longitude }, { latitude: 48.85, longitude: 2.35 }, { latitude: 0, longitude: 179.99997 },
    { latitude: 89.9999, longitude: -40 }, { latitude: -89.9999, longitude: 140 }]) {
    // La referència comprova tots els veïns propers sense usar la cerca optimitzada.
    const candidates = gridDisk(latLngToCell(point.latitude, point.longitude, H3_RESOLUTION), 16);
    const expected = candidates.filter((id) => cellToBoundary(id).every(
      ([latitude, longitude]) => distanceMeters(point, { latitude, longitude }) <= sampleRadius));
    const cells = cellsWithinRadius(point, sampleRadius);
    expect(new Set(cells)).toEqual(new Set(expected));
    expect(cellsWithinRadius(point, sampleRadius)).toEqual(cells);
  }
});

test.each([0, 1, 10, 40, 100, 150, 350])('preserves %i spherical metres at the antimeridian and poles', (meters) => {
  for (const origin of [{ latitude: 0, longitude: 179.9999 }, { latitude: 90, longitude: 12 }, { latitude: -90, longitude: -17 }]) {
    for (const angle of [0, Math.PI / 3, Math.PI, 3 * Math.PI / 2]) {
      const end = destination(origin, meters, angle);
      const distance = distanceMeters(origin, end);
      expect(Number.isFinite(distance)).toBe(true);
      expect(distance).toBeCloseTo(meters, 5);
      expect(distanceMeters(end, origin)).toBeCloseTo(distance, 5);
      expect(distanceToEdge(unitVector(end), unitVector(origin), unitVector(origin))).toBeCloseTo(meters, 5);
      expect(distanceMeters(origin, interpolateOnSphere(origin, end, .5))).toBeCloseTo(meters / 2, 5);
    }
  }
});

test('credits resolution 13 cells wholly within the physical discovery disk', () => {
  const result = exploreFix(null, initial)!;
  expect(result.stroke).toMatchObject({ from: null, radius: 40 });
  const cells = result.cells.map(describeCell);
  const credited = cells.reduce((sum, { area }) => sum + area, 0);
  expect(credited).toBeGreaterThan(3_200);
  expect(credited).toBeLessThan(Math.PI * sampleRadius ** 2);
  expect(cells.every(({ id, area }) => getResolution(id) === H3_RESOLUTION && area > 0 && cellToBoundary(id).every(
    ([latitude, longitude]) => distanceMeters(initial, { latitude, longitude }) <= sampleRadius,
  ))).toBe(true);
});

test('precision gates the fix and never changes the radius', () => {
  expect(exploreFix(null, { ...initial, accuracy: MAX_GPS_ACCURACY_METERS })?.footprint).toEqual(exploreFix(null, initial)?.footprint);
  for (const accuracy of [MAX_GPS_ACCURACY_METERS + 1, null, -1, NaN]) {
    expect(exploreFix(null, { ...initial, accuracy })).toBeNull();
  }
});

test('rejects exact duplicates, disorder, out-of-range coordinates and impossible jumps', () => {
  expect(exploreFix(initial, initial)).toBeNull();
  expect(exploreFix(initial, { ...initial, timestamp: initial.timestamp - 1 })).toBeNull();
  expect(exploreFix(initial, { ...initial, latitude: 91, timestamp: initial.timestamp + 4_000 })).toBeNull();
  expect(exploreFix(initial, { ...initial, latitude: 29, timestamp: initial.timestamp + 1_000 })).toBeNull();
});

test('interpolates across the antimeridian along the short arc', () => {
  const start = { ...initial, latitude: 0, longitude: 179.99955 };
  const next = { ...start, longitude: -179.99955, timestamp: start.timestamp + 8_000 };
  const result = exploreFix(start, next)!;
  expect(result.cells).toContain(latLngToCell(0, 180, H3_RESOLUTION));
  expect(result.cells.every((id) => Math.abs(cellToLatLng(id)[1]) > 179.99)).toBe(true);
  expect(result.meters).toBeCloseTo(distanceMeters(start, next));
});

test('starts an isolated radius after a signal gap or an overly long segment', () => {
  const isolated = { ...initial, latitude: initial.latitude + 0.004 };
  for (const elapsed of [MAX_SIGNAL_GAP_MS + 1, 12_000]) {
    const next = { ...isolated, timestamp: initial.timestamp + elapsed };
    expect(exploreFix(initial, next)).toEqual(exploreFix(null, next));
  }
});

test('stationary jitter records no movement or new cells', () => {
  const next = { ...initial, longitude: initial.longitude + 0.00002, timestamp: 13_000 };
  expect(exploreFix(initial, next)).toEqual({ cells: [], footprint: null, meters: 0, stroke: null });
  expect(exploreFix(initial, { ...next, timestamp: 220_000 })?.stroke?.from).toBeNull();
  const acrossUncertainty = { ...next, ...destination(initial, 11, Math.PI / 3), speed: 0 };
  expect(exploreFix(initial, acrossUncertainty)?.meters).toBe(0);
  expect(exploreFix(initial, acrossUncertainty)?.stroke).toBeNull();
  expect(exploreFix(initial, { ...acrossUncertainty, speed: 1.1 })?.meters).toBeCloseTo(11, 4);
});

test('supports a disk spanning the geographic pole without distant cells', () => {
  const position = { latitude: 89.9999, longitude: 30 };
  const ids = cellsWithinRadius(position, sampleRadius);
  expect(ids.length).toBeGreaterThan(2);
  expect(ids.every((id) => {
    const [latitude, longitude] = cellToLatLng(id);
    return distanceMeters(position, { latitude, longitude }) < 95;
  })).toBe(true);
});

test('connects a walk and a well sampled vehicle trip but keeps a sparse vehicle gap separate', () => {
  const atDistance = (meters: number, elapsed: number) => ({ ...initial,
    latitude: initial.latitude + meters / EARTH_RADIUS_METERS / rad, timestamp: initial.timestamp + elapsed });
  expect(exploreFix(initial, atDistance(10, 6_000))?.meters).toBeCloseTo(10);
  expect(exploreFix(initial, atDistance(32, 4_000))?.meters).toBeCloseTo(32);
  expect(exploreFix(initial, atDistance(100, 4_000))?.meters).toBeCloseTo(100);
  const sparse = atDistance(250, 10_000);
  expect(exploreFix(initial, sparse)).toEqual(exploreFix(null, sparse));
});

test('isolates good-enough fixes with large uncertainty instead of bridging noise', () => {
  const next = { ...initial, ...destination(initial, 30, 1), accuracy: 20, timestamp: initial.timestamp + 5_000 };
  expect(exploreFix(initial, next)).toEqual(exploreFix(null, next));
});

test.each([
  { latitude: 0, longitude: 179.99995 }, { latitude: 85, longitude: 30 }, { latitude: 89.99995, longitude: 30 },
])('uses the same geodesic radius at $latitude latitude', (center) => {
  expect(EXPLORATION_RADIUS_METERS).toBe(40);
  const rim = destination(center, EXPLORATION_RADIUS_METERS, Math.PI / 2);
  expect(distanceMeters(center, rim)).toBeCloseTo(40, 4);
});
