// Calcula el cercle d'error i el rumb només amb mostres recents i coherents.
import { intersection, type Polygon } from 'polygon-clipping';
import { MAX_GPS_ACCURACY_METERS, MAX_SPEED_METERS_PER_SECOND } from '../exploration/config';
import { destination, initialBearing } from '../exploration/sphere';
import type { Fix } from '../types/exploration';
import { distanceMeters, wrapLongitude } from '../utils/geo';
import { collection, featuresFor, worldBounds } from './fog';
import { rectangle } from './territoryGeometry';

export const positionMaxAge = 65_000;

function validPosition(fix: Fix) {
  return Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90 &&
    Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180;
}

export function courseFromFixes(previous: Fix | undefined, next: Fix) {
  if (!previous || !validPosition(previous) || !validPosition(next) ||
    !Number.isFinite(previous.timestamp) || !Number.isFinite(next.timestamp) ||
    previous.accuracy == null || next.accuracy == null ||
    !Number.isFinite(previous.accuracy) || !Number.isFinite(next.accuracy) ||
    Math.min(previous.accuracy, next.accuracy) < 0 ||
    Math.max(previous.accuracy, next.accuracy) > MAX_GPS_ACCURACY_METERS) return;
  const seconds = (next.timestamp - previous.timestamp) / 1000;
  if (seconds <= 0 || seconds > 24) return;
  const distance = distanceMeters(previous, next);
  if (distance < Math.max(10, Math.hypot(previous.accuracy, next.accuracy)) || distance / seconds > MAX_SPEED_METERS_PER_SECOND) return;
  return (initialBearing(previous, next) * 180 / Math.PI + 360) % 360;
}

export function accuracyCircle(fix: Fix) {
  if (!validPosition(fix) || fix.accuracy == null || !Number.isFinite(fix.accuracy) ||
    fix.accuracy <= 0 || fix.accuracy > 1_000) return;
  const vertices = Array.from({ length: 40 }, (_, index) => {
    const point = destination(fix, fix.accuracy!, index * Math.PI / 20);
    return [fix.longitude + wrapLongitude(point.longitude - fix.longitude), point.latitude] as [number, number];
  });
  const ring = [...vertices, vertices[0]];
  const world = rectangle(worldBounds);
  const copies: Polygon[] = [[ring]];
  if (ring.some(([x]) => x > 180)) copies.push([ring.map(([x, y]) => [x - 360, y])]);
  if (ring.some(([x]) => x < -180)) copies.push([ring.map(([x, y]) => [x + 360, y])]);
  return collection(featuresFor(intersection(world, copies)));
}
