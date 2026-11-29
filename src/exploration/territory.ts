// Defineix la petjada física d'una observació i els centres dels discos que la formen.
import type { Coordinate } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { PATH_SAMPLE_METERS } from './config';
import { interpolateOnSphere } from './sphere';

export interface TerritoryStroke {
  from: Coordinate | null;
  to: Coordinate;
  radius: number;
}

export interface SavedStroke extends TerritoryStroke {
  tripId: number;
  timestamp: number;
}

export function strokeKey({ tripId, timestamp }: SavedStroke) {
  return `${tripId}:${timestamp}`;
}

export function strokeCenters({ from, to, radius }: TerritoryStroke) {
  if (!from) return [to];
  const steps = Math.max(1, Math.ceil(distanceMeters(from, to) / Math.min(PATH_SAMPLE_METERS, radius / 3)));
  return [from, ...Array.from({ length: steps - 1 }, (_, index) => interpolateOnSphere(from, to, (index + 1) / steps)), to];
}
