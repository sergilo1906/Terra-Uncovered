// Calculem la unió dels contorns dels premis. No sumem dues vegades una regió dins d'un país.
import { union, type MultiPolygon } from 'polygon-clipping';
import { EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';
import { territoryOutline } from './unlockGeometry';

export function geographicArea(shape: MultiPolygon) {
  const radians = Math.PI / 180;
  function ringArea(ring: MultiPolygon[number][number]) {
    let sum = 0;
    for (let i = 1; i < ring.length; i++) {
      const [lon, lat] = ring[i];
      const [oldLon, oldLat] = ring[i - 1];
      sum += wrapLongitude(lon - oldLon) * radians * (Math.sin(oldLat * radians) + Math.sin(lat * radians));
    }
    return Math.abs(sum) * EARTH_RADIUS_METERS ** 2 / 2;
  }
  return shape.reduce((total, [outer, ...holes]) =>
    total + Math.max(0, ringArea(outer) - holes.reduce((area, hole) => area + ringArea(hole), 0)), 0);
}

export async function estimateRevealedArea(awards: string[], current: () => boolean) {
  const ids = [...new Set(awards)];
  const countries = new Set(ids.filter((id) => id.startsWith('country:')));
  const primary = ids.filter((id) => id.startsWith('country:') || !countries.has(`country:${id.split(':')[1]}`));
  if (primary.length > 96) return;
  const outlines: MultiPolygon[] = [];
  let vertices = 0;
  for (const id of primary) {
    if (!current()) return;
    const shape = await territoryOutline(id);
    if (!shape?.length) return;
    vertices += shape.reduce((size, polygon) => size + polygon.reduce((sum, ring) => sum + ring.length, 0), 0);
    if (vertices > 120_000) return;
    outlines.push(shape);
  }
  if (!current()) return;
  return outlines.length ? geographicArea(union(outlines[0], ...outlines.slice(1))) : 0;
}
