// Filtra l'antiguitat i l'origen de les mostres que entrega el sistema operatiu.
import type { LocationObject } from 'expo-location';
import type { Fix, TrackingMode } from '../types/exploration';
import { isProbableFlight } from './trackingPolicy';
import { MAX_GPS_ACCURACY_METERS } from '../exploration/config';

export function isFreshNativeFix({ timestamp, mocked }: LocationObject, receivedAt: number, maxAge: number) {
  return mocked !== true && timestamp >= receivedAt - maxAge && timestamp <= receivedAt + 2_000;
}

export function physicalFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  return receivedFixes(locations, mode, receivedAt).filter((fix) => !isProbableFlight(fix));
}

export function receivedFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  // Els lots de fons admeten el retard normal que introdueix el sistema per estalviar bateria.
  const maxAge = mode === 'foreground' ? 15_000 : 90_000;
  return locations.filter((location) => !!location.coords && isFreshNativeFix(location, receivedAt, maxAge))
    .map(({ coords, timestamp }) => ({
      latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp,
      speed: coords.speed, altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy,
    }));
}

export function usableFix(fix: Fix) {
  return Number.isSafeInteger(fix.timestamp) && fix.timestamp >= 0 && Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90 &&
    Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180 && fix.accuracy !== null && Number.isFinite(fix.accuracy) &&
    fix.accuracy >= 0 && fix.accuracy <= MAX_GPS_ACCURACY_METERS;
}
