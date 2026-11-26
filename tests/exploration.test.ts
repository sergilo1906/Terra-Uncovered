// Prova la validació GPS, el radi de descobriment i els talls de senyal.
import { cellToLatLng, getResolution, latLngToCell, polygonToCellsExperimental, POLYGON_TO_CELLS_FLAGS } from 'h3-js';
import { EXPLORATION_RADIUS_METERS, H3_RESOLUTION, MAX_GPS_ACCURACY_METERS, MAX_SIGNAL_GAP_MS } from '../src/exploration/config';
import { exploreFix as discover } from '../src/exploration/engine';
import { cellsInFootprint, describeCell } from '../src/exploration/footprint';
import type { Fix } from '../src/types/exploration';
import { distanceMeters, EARTH_RADIUS_METERS, wrapLongitude } from '../src/utils/geo';

const initial: Fix = { latitude: 28.125, longitude: -15.437, accuracy: 8, timestamp: 10_000 };
const rad = Math.PI / 180;
const sampleRadius = 40;
const exploreFix = (anchor: Fix | null, fix: Fix) => discover(anchor, fix, anchor, MAX_SIGNAL_GAP_MS, sampleRadius);

function referenceDisk({ latitude, longitude }: Fix): [number, number][] {
  const lat = latitude * rad;
  const lng = longitude * rad;
  const angular = sampleRadius / EARTH_RADIUS_METERS;
  return Array.from({ length: 96 }, (_, index) => {
    const direction = index * 2 * Math.PI / 96;
    const nextLat = Math.asin(Math.sin(lat) * Math.cos(angular) + Math.cos(lat) * Math.sin(angular) * Math.cos(direction));
    const nextLng = lng + Math.atan2(Math.sin(direction) * Math.sin(angular) * Math.cos(lat),
      Math.cos(angular) - Math.sin(lat) * Math.sin(nextLat));
    return [nextLat / rad, wrapLongitude(nextLng / rad)];
  });
}

test('reveals all H3 11 cells overlapping a 40 m disk, including cells whose centres are outside', () => {
  const result = exploreFix(null, initial)!;
  const expected = polygonToCellsExperimental(referenceDisk(initial), H3_RESOLUTION, POLYGON_TO_CELLS_FLAGS.containmentOverlapping);
  expect(result.cells.slice().sort()).toEqual(expected.sort());
  const cells = result.cells.map(describeCell);
  expect(cells.some((cell) => distanceMeters(initial, cell) > sampleRadius)).toBe(true);
  expect(cells.every(({ id, area }) => getResolution(id) === 11 && area > 0)).toBe(true);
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
  expect(exploreFix(initial, next)).toEqual({ cells: [], footprint: null, meters: 0 });
  expect(exploreFix(initial, { ...next, timestamp: 220_000 })).toEqual({ cells: [], footprint: null, meters: 0 });
});

test('supports a disk spanning the geographic pole without distant cells', () => {
  const position = { latitude: 89.9999, longitude: 30 };
  const ids = cellsInFootprint(position, sampleRadius);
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
  expect(exploreFix(initial, atDistance(100, 4_000))?.meters).toBeCloseTo(100);
  const sparse = atDistance(250, 10_000);
  expect(exploreFix(initial, sparse)).toEqual(exploreFix(null, sparse));
});

test('the production radius is 10 km and the disk does not spread farther', () => {
  expect(EXPLORATION_RADIUS_METERS).toBe(10_000);
  const ids = new Set(cellsInFootprint(initial));
  const pointAt = (meters: number) => latLngToCell(initial.latitude + meters / EARTH_RADIUS_METERS / rad, initial.longitude, H3_RESOLUTION);
  expect(ids.size).toBeGreaterThan(100_000);
  expect(ids.has(pointAt(9_900))).toBe(true);
  expect(ids.has(pointAt(10_100))).toBe(false);
});

test.each([
  ['the antimeridian', { latitude: 0, longitude: 179.99 }, [0, -179.96], [0, -179.8]],
  ['the north pole', { latitude: 89.99, longitude: 30 }, [89.94, -150], [89.8, -150]],
] as const)('keeps the 10 km footprint local across %s', (_place, center, inside, outside) => {
  const ids = new Set(cellsInFootprint(center));
  expect(ids.has(latLngToCell(inside[0], inside[1], H3_RESOLUTION))).toBe(true);
  expect(ids.has(latLngToCell(outside[0], outside[1], H3_RESOLUTION))).toBe(false);
});
