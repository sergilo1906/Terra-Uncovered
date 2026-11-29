// Filtra l'antiguitat i l'origen de les mostres que entrega el sistema operatiu.
import type { LocationObject } from 'expo-location';
import type { Fix, TrackingMode } from '../types/exploration';

export function isFreshNativeFix({ timestamp, mocked }: LocationObject, receivedAt: number, maxAge: number) {
  return mocked !== true && timestamp >= receivedAt - maxAge && timestamp <= receivedAt + 2_000;
}

export function physicalFixes(locations: LocationObject[], mode: TrackingMode, receivedAt: number): Fix[] {
  // Els lots de fons admeten el retard normal que introdueix el sistema per estalviar bateria.
  const maxAge = mode === 'foreground' ? 15_000 : 90_000;
  return locations.filter((location) => isFreshNativeFix(location, receivedAt, maxAge))
    .map(({ coords, timestamp }) => ({
      latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp,
      speed: coords.speed, altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy,
    }));
}
