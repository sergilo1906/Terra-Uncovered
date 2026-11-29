// Comprova anells reals i calcula el marge del GPS fins a la frontera més propera.
import type { Coordinate } from '../types/exploration';

export interface BoundaryPart {
  part: number;
  id: string;
  kind: string;
  west: number;
  east: number;
  rings: Uint8Array;
}

const degrees = 1_000_000;
const latitudeMeters = 110_500;

export function longitudeMeters(latitude: number) {
  return Math.max(1, Math.cos(latitude * Math.PI / 180) * latitudeMeters);
}

export function checkBoundary(point: Coordinate, polygon: BoundaryPart, ignoreDateLineCut = false) {
  const view = new DataView(polygon.rings.buffer, polygon.rings.byteOffset, polygon.rings.byteLength);
  const centralLongitude = (polygon.west + polygon.east) / 2;
  const longitude = point.longitude + 360 * Math.round((centralLongitude - point.longitude) / 360);
  const sx = longitudeMeters(point.latitude);
  let offset = 4;
  let inside = false;
  let distanceSquared = Infinity;
  const count = view.getUint32(0, true);
  for (let ring = 0; ring < count; ring++) {
    const length = view.getUint32(offset, true);
    offset += 4;
    let inRing = false;
    let lon = view.getInt32(offset, true) / degrees;
    let x = (lon - longitude) * sx;
    let y = (view.getInt32(offset + 4, true) / degrees - point.latitude) * latitudeMeters;
    for (let index = 1; index < length; index++) {
      const nextLon = view.getInt32(offset + 8 * index, true) / degrees;
      const nextX = (nextLon - longitude) * sx;
      const nextY = (view.getInt32(offset + 8 * index + 4, true) / degrees - point.latitude) * latitudeMeters;
      const dx = nextX - x, dy = nextY - y;
      if ((y > 0) !== (nextY > 0) && x - dx * y / dy > 0) inRing = !inRing;
      if (!ignoreDateLineCut || lon !== nextLon || Math.abs(lon) !== 180) {
        const size = dx * dx + dy * dy;
        const at = size ? Math.max(0, Math.min(1, -(x * dx + y * dy) / size)) : 0;
        distanceSquared = Math.min(distanceSquared, (x + dx * at) ** 2 + (y + dy * at) ** 2);
      }
      lon = nextLon;
      x = nextX;
      y = nextY;
    }
    offset += 8 * length;
    if (ring === 0) inside = inRing;
    else if (inRing) inside = false;
  }
  return { inside, boundaryMeters: Math.sqrt(distanceSquared) };
}

export function matchingParts(point: Coordinate, parts: BoundaryPart[], accuracy: number, horizon: number) {
  const inside = new Set<string>();
  const uncertain = new Set<string>();
  const joined = new Set<string>();
  if ((180 - Math.abs(point.longitude)) * longitudeMeters(point.latitude) <= horizon) {
    // Un tall a 180° és invisible quan el mateix territori continua a l'altre costat.
    const east = new Set(parts.filter((part) => part.east >= 179.99999 &&
      checkBoundary({ ...point, longitude: 179.99999 }, part).inside).map(({ id }) => id));
    for (const part of parts) {
      if (east.has(part.id) && part.west <= -179.99999 &&
        checkBoundary({ ...point, longitude: -179.99999 }, part).inside) joined.add(part.id);
    }
    if (Math.abs(point.longitude) === 180) for (const id of joined) inside.add(id);
  }
  let clearance = horizon;
  for (const part of parts) {
    const match = checkBoundary(point, part, joined.has(part.id));
    if (match.inside) inside.add(part.id);
    if (match.boundaryMeters <= accuracy) uncertain.add(part.kind);
    clearance = Math.min(clearance, match.boundaryMeters);
  }
  return { inside, uncertain, clearance };
}
