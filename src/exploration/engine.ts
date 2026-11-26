// Valida cada posició i calcula quines cel·les i metres es poden atribuir a l'observació.
import type { Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { EXPLORATION_RADIUS_METERS, MAX_GPS_ACCURACY_METERS, MAX_INTERPOLATED_METERS, MAX_SIGNAL_GAP_MS, MAX_SPEED_METERS_PER_SECOND, PATH_SAMPLE_METERS } from './config';
import { cellsInFootprint } from './footprint';
import { interpolateOnSphere } from './sphere';

interface Discovery {
  cells: string[];
  footprint: string[] | null;
  meters: number;
}

export function exploreFix(
  anchor: Fix | null, fix: Fix, previous = anchor, maxSignalGapMs = MAX_SIGNAL_GAP_MS, radius = EXPLORATION_RADIUS_METERS,
): Discovery | null {
  if (
    !Number.isFinite(fix.timestamp) || fix.timestamp < 0 ||
    !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 ||
    !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 ||
    fix.accuracy === null || !Number.isFinite(fix.accuracy) ||
    fix.accuracy < 0 || fix.accuracy > MAX_GPS_ACCURACY_METERS
  ) return null;

  // L'última mostra serveix per validar la velocitat; l'ancoratge marca l'últim moviment real.
  const elapsed = previous ? fix.timestamp - previous.timestamp : 0;
  if (previous && elapsed <= 0) return null;
  const continuous = previous !== null && elapsed <= maxSignalGapMs;
  if (continuous && distanceMeters(previous, fix) > MAX_SPEED_METERS_PER_SECOND * elapsed / 1_000) return null;

  const distance = anchor ? distanceMeters(anchor, fix) : 0;
  const minMovement = Math.max(6, Math.max(anchor?.accuracy ?? 0, fix.accuracy) / 2);
  if (anchor && distance < minMovement) return { cells: [], footprint: null, meters: 0 };

  const footprint = cellsInFootprint(fix, radius);
  // Interpola trams curts i continus. Si falta senyal, obre només al punt on torna el GPS.
  const bridge = anchor && continuous && distance <= MAX_INTERPOLATED_METERS;
  // En un radi de 10 km, dos discos separats 150 m ja cobreixen el tram amb un marge inferior a 30 cm.
  if (bridge && radius < 500) {
    const cells = new Set(footprint);
    const steps = Math.ceil(distance / PATH_SAMPLE_METERS);
    for (let i = 1; i < steps; i++) {
      for (const id of cellsInFootprint(interpolateOnSphere(anchor, fix, i / steps), radius)) cells.add(id);
    }
    return { cells: [...cells], footprint, meters: distance };
  }
  return { cells: footprint, footprint, meters: bridge ? distance : 0 };
}
