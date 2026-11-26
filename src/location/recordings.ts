// Converteix les posicions natives en registres interns i avisa la interfície quan s'han desat.
import type { LocationObject } from 'expo-location';
import { recordFixes } from '../database/explorationRepository';
import type { TrackingMode } from '../types/exploration';

const listeners = new Set<(newCells: string[]) => void>();

export function subscribeToRecordings(listener: (newCells: string[]) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifyRecordings(newCells: string[] = []) {
  for (const listener of listeners) listener(newCells);
}

export async function recordLocations(locations: LocationObject[], mode: TrackingMode, tripId?: number) {
  const physical = locations.filter(({ mocked }) => mocked !== true);
  if (!physical.length) return;
  const result = await recordFixes(physical.map(({ coords, timestamp }) => ({
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: coords.accuracy,
    timestamp,
  })), mode, tripId);
  if (result) notifyRecordings(result.newCells);
}
