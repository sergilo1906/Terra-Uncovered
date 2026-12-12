// Centrem la càmera segons la precisió del GPS i triem la còpia del món més propera.
import type { Coordinate, Fix } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';
import { MAX_GPS_ACCURACY_METERS } from '../exploration/config';
import { validMapPosition } from './positionOverlay';
import { zoomStep } from './viewport';

export function atlasCameraCenter({ longitude, latitude }: Coordinate, reference: number): [number, number] | undefined {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(latitude) > 90) return;
  const origin = Number.isFinite(reference) ? reference : 0;
  return [origin + wrapLongitude(longitude - origin), Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude))];
}

export function locationZoom(accuracy: Fix['accuracy'], currentZoom: number, approximate = false, remembered = false) {
  if (accuracy == null || !Number.isFinite(accuracy) || accuracy > 1_000) return 10;
  if (approximate || accuracy > 100) return 12;
  if (remembered) return 14;
  return zoomStep(Number.isFinite(currentZoom) ? Math.max(currentZoom, 15.75) : 15.75, 0);
}

export function canFollowPosition(fix: Fix, stale: boolean, approximate: boolean) {
  return !stale && !approximate && validMapPosition(fix) && fix.accuracy != null && fix.accuracy <= MAX_GPS_ACCURACY_METERS;
}
