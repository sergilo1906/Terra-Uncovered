// Filtra l'antiguitat i l'origen de les mostres que entrega el sistema operatiu.
import type { LocationObject } from 'expo-location';
import type { Fix, TrackingMode } from '../types/exploration';
import { isProbableFlight } from './trackingPolicy';
import { MAX_GPS_ACCURACY_METERS } from '../exploration/config';

export function nativeMilliseconds(location: LocationObject, platform: string): LocationObject {
  const { timestamp } = location;
  // Core Location entrega un Double en mil·lisegons. El contracte intern i SQLite usen enters.
  return platform === 'ios' && timestamp >= 0 && timestamp <= Number.MAX_SAFE_INTEGER && !Number.isInteger(timestamp)
    ? { ...location, timestamp: Math.trunc(timestamp) } : location;
}

export function isFreshNativeFix({ timestamp, mocked }: LocationObject, receivedAt: number, maxAge: number) {
  return mocked !== true && Number.isSafeInteger(timestamp) && timestamp >= 0 &&
    timestamp >= receivedAt - maxAge && timestamp <= receivedAt + 2_000;
}

// La posició del mapa admet precisió baixa. Les proves físiques fan una comprovació més estricta.
export function nativeFix(location: LocationObject, now: number, maxAge: number, platform?: string): Fix | undefined {
  const { coords, timestamp, mocked } = platform ? nativeMilliseconds(location, platform) : location;
  if (!coords || !isFreshNativeFix({ coords, timestamp, mocked }, now, maxAge) ||
    !Number.isFinite(coords.latitude) || Math.abs(coords.latitude) > 90 ||
    !Number.isFinite(coords.longitude) || Math.abs(coords.longitude) > 180) return;
  const nonNegative = (value: number | null | undefined) => value != null && Number.isFinite(value) && value >= 0 ? value : null;
  return { latitude: coords.latitude, longitude: coords.longitude, timestamp, accuracy: nonNegative(coords.accuracy),
    speed: nonNegative(coords.speed), altitude: Number.isFinite(coords.altitude) ? coords.altitude : null,
    altitudeAccuracy: nonNegative(coords.altitudeAccuracy) };
}

export function physicalFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  return receivedFixes(locations, mode, receivedAt).filter((fix) => !isProbableFlight(fix));
}

export function receivedFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  const maxAge = mode === 'foreground' ? 15_000 : 90_000;
  const unique = new Map<number, Fix>();
  for (const location of locations) {
    const fix = nativeFix(location, receivedAt, mode === 'background' ? 300_000 : maxAge);
    if (!fix) continue;
    const previous = unique.get(fix.timestamp);
    // En un empat conservem l'observació completa amb el marge d'error més petit.
    if (previous && (previous.accuracy ?? Infinity) <= (fix.accuracy ?? Infinity)) continue;
    unique.set(fix.timestamp, fix);
  }
  const ordered = [...unique.values()].sort((a, b) => a.timestamp - b.timestamp);
  let first = ordered.findIndex(({ timestamp }) => timestamp >= receivedAt - maxAge);
  if (first < 0) return [];
  // Un lot natiu amb una lectura recent pot aportar precedents. Un punt antic aïllat no acredita cap recorregut.
  if (mode === 'background' && ordered.slice(first).some(usableFix)) {
    while (first > 0 && ordered[first].timestamp - ordered[first - 1].timestamp <= 27_000) first--;
  }
  return ordered.slice(first);
}

export function usableFix(fix: Fix) {
  return Number.isSafeInteger(fix.timestamp) && fix.timestamp >= 0 && Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90 &&
    Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180 && fix.accuracy !== null && Number.isFinite(fix.accuracy) &&
    fix.accuracy >= 0 && fix.accuracy <= MAX_GPS_ACCURACY_METERS;
}
