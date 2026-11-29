// Tallem els recorreguts continus en trossos curts i comparem el seu centre amb les traces anteriors.
import { gridDisk, latLngToCell } from 'h3-js';
import { FAST_GROUND_METERS } from '../exploration/config';
import { interpolateOnSphere } from '../exploration/sphere';
import type { Coordinate } from '../types/exploration';
import { distanceMeters, wrapLongitude } from '../utils/geo';

const pieceLength = 12;
const jitterMeters = 11;
const bucketResolution = 11;
const alignment = Math.cos(Math.PI / 4);

export type LinePiece = { from: Coordinate; to: Coordinate; center: Coordinate; millimeters: number; bucket: string };
export type Line = Pick<LinePiece, 'from' | 'to'>;

export function splitDistance(from: Coordinate, to: Coordinate): LinePiece[] {
  const length = distanceMeters(from, to);
  if (!(length > 0 && length <= FAST_GROUND_METERS + .001)) return [];
  const steps = Math.ceil(length / pieceLength);
  const points = [from, ...Array.from({ length: steps - 1 }, (_, i) => interpolateOnSphere(from, to, (i + 1) / steps)), to];
  return points.slice(0, -1).map((start, index) => {
    const end = points[index + 1];
    const center = interpolateOnSphere(start, end, .5);
    const millimeters = Math.round(length * (index + 1) / steps * 1000) - Math.round(length * index / steps * 1000);
    return { from: start, to: end, center, millimeters, bucket: latLngToCell(center.latitude, center.longitude, bucketResolution) };
  });
}

export function nearbyBuckets(pieces: LinePiece[]) {
  return [...new Set([...new Set(pieces.map(({ bucket }) => bucket))].flatMap((bucket) => gridDisk(bucket, 2)))];
}

// Una cruïlla perpendicular no és la mateixa carretera. Acceptem tots dos sentits del mateix traçat.
export function alreadyTraveled(piece: LinePiece, history: Line[]) {
  const latitudeScale = 111_195;
  const longitudeScale = Math.cos(piece.center.latitude * Math.PI / 180) * latitudeScale;
  function project(point: Coordinate) {
    return { x: wrapLongitude(point.longitude - piece.center.longitude) * longitudeScale,
      y: (point.latitude - piece.center.latitude) * latitudeScale };
  }
  const start = project(piece.from), end = project(piece.to);
  const ux = end.x - start.x, uy = end.y - start.y;
  const size = Math.hypot(ux, uy);
  return history.some(({ from, to }) => {
    const a = project(from), b = project(to);
    const vx = b.x - a.x, vy = b.y - a.y;
    const norm = Math.hypot(vx, vy);
    if (!size || !norm || Math.abs(ux * vx + uy * vy) < alignment * norm * size) return false;
    // Projectar sobre l'eix evita descomptar a cada punt la continuació normal d'una ruta nova.
    const t = -(a.x * vx + a.y * vy) / (norm * norm);
    return t >= -1e-6 && t <= 1 + 1e-6 && Math.hypot(a.x + vx * t, a.y + vy * t) <= jitterMeters;
  });
}
