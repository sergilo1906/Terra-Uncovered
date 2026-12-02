// Valida cada posició i calcula quines cel·les i metres es poden atribuir a l'observació.
import type { Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { EXPLORATION_RADIUS_METERS, FAST_GROUND_METERS, FAST_GROUND_SPEED, MAX_GPS_ACCURACY_METERS, MAX_INTERPOLATED_METERS,
  MAX_SIGNAL_GAP_MS, MAX_SPEED_METERS_PER_SECOND } from './config';
import { cellsWithinRadius } from './footprint';
import { strokeCenters, type TerritoryStroke } from './territory';

interface Discovery {
  cells: string[];
  footprint: string[] | null;
  meters: number;
  stroke: TerritoryStroke | null;
}

export function exploreFix(
  anchor: Fix | null, fix: Fix, previous = anchor, maxSignalGapMs = MAX_SIGNAL_GAP_MS, radius = EXPLORATION_RADIUS_METERS,
): Discovery | null {
  if (
    !Number.isSafeInteger(fix.timestamp) || fix.timestamp < 0 ||
    !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 ||
    !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 ||
    fix.accuracy === null || !Number.isFinite(fix.accuracy) ||
    fix.accuracy < 0 || fix.accuracy > MAX_GPS_ACCURACY_METERS
  ) return null;

  // L'última mostra serveix per validar la velocitat; l'ancoratge marca l'últim moviment real.
  const elapsed = previous ? fix.timestamp - previous.timestamp : 0;
  if (previous && elapsed <= 0) return null;
  const continuous = previous !== null && elapsed <= maxSignalGapMs;
  const observedDistance = previous ? distanceMeters(previous, fix) : 0;
  const nativeSpeed = fix.speed ?? -1;
  const reliableFastSample = continuous && elapsed <= 4_000 && observedDistance > 0 &&
    nativeSpeed >= 50 && nativeSpeed <= FAST_GROUND_SPEED && Math.abs(observedDistance * 1_000 / elapsed - nativeSpeed) <= 8 &&
    (fix.altitudeAccuracy ?? Infinity) >= 0 && (fix.altitudeAccuracy ?? Infinity) <= 40 &&
    (fix.altitude ?? Infinity) >= -500 && (fix.altitude ?? Infinity) <= 1_400 &&
    Math.max(previous?.accuracy ?? Infinity, fix.accuracy) <= 10;
  // Permetem trams curts de tren quan la precisió, l'altura i dues mesures de velocitat concorden.
  const speedLimit = reliableFastSample ? FAST_GROUND_SPEED : MAX_SPEED_METERS_PER_SECOND;
  if (continuous && observedDistance > speedLimit * elapsed / 1_000 +
    Math.min(previous.accuracy ?? 0, fix.accuracy)) return null;

  const distance = anchor ? distanceMeters(anchor, fix) : 0;
  // Si el sensor també indica repòs, un desplaçament dins dels dos marges continua sent soroll.
  const stationaryMargin = nativeSpeed >= 0 && nativeSpeed <= 0.2 ? (anchor?.accuracy ?? 0) + fix.accuracy : 0;
  const minMovement = Math.max(6, Math.max(anchor?.accuracy ?? 0, fix.accuracy) / 2, stationaryMargin);
  if (anchor && continuous && distance < minMovement) return { cells: [], footprint: null, meters: 0, stroke: null };

  // La precisió condiciona si podem unir els punts, però el radi sempre és el mateix.
  const bridge = anchor && continuous && distance <= (reliableFastSample ? FAST_GROUND_METERS : MAX_INTERPOLATED_METERS) &&
    Math.max(previous.accuracy ?? Infinity, anchor.accuracy ?? Infinity, fix.accuracy) <= 16;
  const to = { latitude: fix.latitude, longitude: fix.longitude };
  const from = bridge ? { latitude: anchor.latitude, longitude: anchor.longitude } : null;
  const stroke = { from, to, radius };
  const footprint = cellsWithinRadius(fix, radius);
  const cells = new Set(footprint);
  for (const center of strokeCenters(stroke).slice(1, -1)) {
    for (const id of cellsWithinRadius(center, radius)) cells.add(id);
  }
  return { cells: [...cells], footprint, meters: bridge ? distance : 0, stroke };
}
