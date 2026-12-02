// Filtra l'antiguitat i l'origen de les mostres que entrega el sistema operatiu.
import type { LocationObject } from 'expo-location';
import type { Fix, TrackingMode } from '../types/exploration';
import { isProbableFlight } from './trackingPolicy';
import { MAX_GPS_ACCURACY_METERS } from '../exploration/config';

export function isFreshNativeFix({ timestamp, mocked }: LocationObject, receivedAt: number, maxAge: number) {
  return mocked !== true && Number.isSafeInteger(timestamp) && timestamp >= 0 &&
    timestamp >= receivedAt - maxAge && timestamp <= receivedAt + 2_000;
}

export function physicalFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  return receivedFixes(locations, mode, receivedAt).filter((fix) => !isProbableFlight(fix));
}

export function receivedFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  const maxAge = mode === 'foreground' ? 15_000 : 90_000;
  const unique = new Map<number, Fix>();
  for (const location of locations) {
    if (!location.coords || !isFreshNativeFix(location, receivedAt, mode === 'background' ? 300_000 : maxAge)) continue;
    const { coords, timestamp } = location;
    const fix: Fix = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp,
      speed: coords.speed, altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy };
    const previous = unique.get(timestamp);
    // Una còpia imprecisa o invàlida no ha de substituir una observació aprofitable del mateix instant.
    if (previous && usableFix(previous) &&
      (!usableFix(fix) || previous.accuracy! < fix.accuracy!)) continue;
    unique.set(timestamp, fix);
  }
  const ordered = [...unique.values()].sort((a, b) => a.timestamp - b.timestamp);
  let first = ordered.findIndex(({ timestamp }) => timestamp >= receivedAt - maxAge);
  if (first < 0) return [];
  // Un lot natiu amb una lectura recent pot aportar precedents. Un punt antic aïllat no acredita cap recorregut.
  if (mode === 'background') while (first > 0 && ordered[first].timestamp - ordered[first - 1].timestamp <= 27_000) first--;
  return ordered.slice(first);
}

export function usableFix(fix: Fix) {
  return Number.isSafeInteger(fix.timestamp) && fix.timestamp >= 0 && Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90 &&
    Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180 && fix.accuracy !== null && Number.isFinite(fix.accuracy) &&
    fix.accuracy >= 0 && fix.accuracy <= MAX_GPS_ACCURACY_METERS;
}
