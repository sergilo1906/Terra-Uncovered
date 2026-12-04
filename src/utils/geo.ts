// Dona operacions comunes per a longituds i distàncies geogràfiques.
import type { Bounds, Coordinate } from '../types/exploration';

export const MERCATOR_LIMIT = 85.05112878;
export const EARTH_RADIUS_METERS = 6_371_004.4;
const radians = Math.PI / 180;

export function wrapLongitude(value: number) {
  return ((value + 180) % 360 + 360) % 360 - 180;
}

export function distanceMeters(a: Coordinate, b: Coordinate) {
  const dLat = (b.latitude - a.latitude) * radians;
  const dLon = wrapLongitude(b.longitude - a.longitude) * radians;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Capsa que conté el radi geodèsic. Si arriba a un pol, cal cercar totes les longituds.
export function radiusBounds(point: Coordinate, meters: number): Bounds {
  const angle = meters / EARTH_RADIUS_METERS;
  const latitude = point.latitude * radians;
  const south = Math.max(-Math.PI / 2, latitude - angle);
  const north = Math.min(Math.PI / 2, latitude + angle);
  const longitude = south === -Math.PI / 2 || north === Math.PI / 2
    ? 180 : Math.asin(Math.sin(angle) / Math.cos(latitude)) / radians;
  return { west: point.longitude - longitude, east: point.longitude + longitude,
    south: south / radians, north: north / radians };
}
