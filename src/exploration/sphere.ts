// Calcula distàncies a la vora d'una cel·la sobre la superfície esfèrica de la Terra.
import type { Coordinate } from '../types/exploration';
import { EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';

type Vector = [number, number, number];
const rad = Math.PI / 180;

export function unitVector({ latitude, longitude }: Coordinate): Vector {
  const lat = latitude * rad;
  const lng = longitude * rad;
  return [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)];
}

function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vector, b: Vector): Vector {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function angularDistance(a: Vector, b: Vector) {
  return Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
}

// Busca la distància al punt més proper de l'arc, amb els dos extrems inclosos.
export function distanceToEdge(center: Vector, start: Vector, end: Vector) {
  const axis = cross(start, end);
  const magnitude = Math.hypot(...axis);
  if (magnitude < 1e-14) return EARTH_RADIUS_METERS * angularDistance(center, start);
  const tangent = cross(axis, start).map((part) => part / magnitude) as Vector;
  const length = Math.atan2(magnitude, dot(start, end));
  const along = Math.atan2(dot(center, tangent), dot(center, start));
  if (along < 0 || along > length) {
    return EARTH_RADIUS_METERS * Math.min(angularDistance(center, start), angularDistance(center, end));
  }
  const closest = start.map((part, index) => part * Math.cos(along) + tangent[index] * Math.sin(along)) as Vector;
  return EARTH_RADIUS_METERS * angularDistance(center, closest);
}

export function interpolateOnSphere(a: Coordinate, b: Coordinate, fraction: number): Coordinate {
  // Interpolar els vectors dona prou precisió per als trams curts que accepta el GPS.
  const from = unitVector(a);
  const to = unitVector(b);
  const [x, y, z] = from.map((part, index) => part + (to[index] - part) * fraction);
  return { latitude: Math.atan2(z, Math.hypot(x, y)) / rad, longitude: Math.atan2(y, x) / rad };
}

// Desplaça un punt una distància real seguint el rumb indicat, també als pols.
export function destination(from: Coordinate, meters: number, direction: number): Coordinate {
  const lat = from.latitude * rad;
  const lng = from.longitude * rad;
  const [x, y, z] = unitVector(from);
  const north = [-Math.sin(lat) * Math.cos(lng), -Math.sin(lat) * Math.sin(lng), Math.cos(lat)];
  const east = [-Math.sin(lng), Math.cos(lng), 0];
  const arc = meters / EARTH_RADIUS_METERS;
  const [a, b, c] = [x, y, z].map((part, index) => part * Math.cos(arc) +
    (north[index] * Math.cos(direction) + east[index] * Math.sin(direction)) * Math.sin(arc));
  return { latitude: Math.atan2(c, Math.hypot(a, b)) / rad, longitude: wrapLongitude(Math.atan2(b, a) / rad) };
}

export function initialBearing(from: Coordinate, to: Coordinate) {
  const a = from.latitude * rad;
  const b = to.latitude * rad;
  const longitude = wrapLongitude(to.longitude - from.longitude) * rad;
  return Math.atan2(Math.sin(longitude) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(longitude));
}
