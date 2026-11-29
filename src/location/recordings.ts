// Converteix les posicions natives en registres interns i avisa la interfície quan s'han desat.
import type { LocationObject } from 'expo-location';
import { recordFixes } from '../database/explorationRepository';
import { resolveNewTerritories } from '../database/territoryQueue';
import { resolveLandmarkSamples } from '../database/landmarkVisits';
import type { SavedStroke } from '../exploration/territory';
import type { TrackingMode } from '../types/exploration';
import { physicalFixes } from './fixes';

const listeners = new Set<(strokes: SavedStroke[]) => void>();

export function subscribeToRecordings(listener: (strokes: SavedStroke[]) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifyRecordings(strokes: SavedStroke[] = []) {
  for (const listener of listeners) listener(strokes);
}

export async function recordLocations(locations: LocationObject[], mode: TrackingMode, tripId?: number) {
  const fixes = physicalFixes(locations, mode, Date.now());
  if (!fixes.length) return;
  const result = await recordFixes(fixes, mode, tripId, 'real', true);
  if (result) {
    notifyRecordings(result.strokes);
    // El territori físic ja s'ha desat. Una errada del catàleg deixa pendents en comptes d'aturar el GPS.
    await Promise.allSettled([
      result.strokes.length ? resolveNewTerritories() : undefined,
      result.queuedPlaces ? resolveLandmarkSamples() : undefined,
    ]);
  }
}
