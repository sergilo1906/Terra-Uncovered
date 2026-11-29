// Generalitza la línia de costa al nivell de detall que es pot llegir a la pantalla.
import type { MultiPolygon, Polygon } from 'polygon-clipping';
import type { Bounds } from '../types/exploration';

export function contourBounds(ring: Polygon[number]): Bounds {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [x, y] of ring) {
    west = Math.min(west, x); south = Math.min(south, y);
    east = Math.max(east, x); north = Math.max(north, y);
  }
  return { west, south, east, north };
}

export function overlaps(a: Bounds, b: Bounds) {
  return a.west < b.east && a.east > b.west && a.north > b.south && a.south < b.north;
}

function thinRing(ring: Polygon[number], zoom: number) {
  const { west, south, east, north } = contourBounds(ring);
  const scaleY = 1 / Math.cos(Math.min(85, Math.abs(north + south) / 2) * Math.PI / 180);
  const tolerance = 0.45 * 360 / (512 * 2 ** zoom);
  if (Math.max(east - west, (north - south) * scaleY) < tolerance) return;
  if (ring.length <= 5) return ring;
  // Conservem els vèrtexs que s'allunyen més d'una fracció de píxel del segment simplificat.
  const end = ring.length - 1;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[end] = 1;
  const pending = [[0, end]];
  while (pending.length) {
    const [start, finish] = pending.pop()!;
    if (finish <= start + 1) continue;
    const [ax, ay] = ring[start];
    const dx = ring[finish][0] - ax;
    const dy = (ring[finish][1] - ay) * scaleY;
    const length = dx * dx + dy * dy;
    let split = -1;
    let largest = tolerance * tolerance;
    for (let i = start + 1; i < finish; i++) {
      const x = ring[i][0] - ax;
      const y = (ring[i][1] - ay) * scaleY;
      const t = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0;
      const error = (x - t * dx) ** 2 + (y - t * dy) ** 2;
      if (error > largest) { largest = error; split = i; }
    }
    if (split >= 0) {
      keep[split] = 1;
      pending.push([start, split], [split, finish]);
    }
  }
  const simplified = ring.filter((_, i) => keep[i]);
  return simplified.length >= 4 ? simplified : ring;
}

export function atlasContours(shape: MultiPolygon, zoom: number) {
  if (zoom >= 11) return shape;
  return shape.flatMap(([outer, ...holes]) => {
    const shell = thinRing(outer, zoom);
    return shell ? [[shell, ...holes.flatMap((ring) => { const hole = thinRing(ring, zoom); return hole ? [hole] : []; })]] : [];
  });
}
