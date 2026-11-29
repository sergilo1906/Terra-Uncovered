// Troba les cel·les H3 senceres dins del cercle de descobriment i en calcula l'àrea real.
import { cellArea, cellToBoundary, cellToLatLng, gridDisk, latLngToCell, UNITS } from 'h3-js';
import type { Cell, Coordinate } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { H3_RESOLUTION } from './config';
import { distanceToEdge, unitVector } from './sphere';

export function describeCell(id: string): Cell {
  const [latitude, longitude] = cellToLatLng(id);
  return { id, latitude, longitude, area: cellArea(id, UNITS.m2) };
}

type Boundary = { points: Coordinate[]; vectors: ReturnType<typeof unitVector>[]; neighbors?: string[] };
const boundaries = new Map<string, Boundary>();
const maxCachedBoundaries = 1_024;

function boundaryFor(id: string) {
  let boundary = boundaries.get(id);
  if (!boundary) {
    const points = cellToBoundary(id).map(([latitude, longitude]) => ({ latitude, longitude }));
    boundary = { points, vectors: points.map(unitVector) };
    // Una ruta torna a tocar les mateixes cel·les. Reutilitzem els contorns sense guardar-los per sempre.
    if (boundaries.size === maxCachedBoundaries) {
      const oldest = boundaries.keys().next().value;
      if (oldest !== undefined) boundaries.delete(oldest);
    }
    boundaries.set(id, boundary);
  }
  return boundary;
}

// Cada cel·la comptada queda sencera dins del radi. La vora del disc la dibuixa el mapa.
export function cellsWithinRadius(position: Coordinate, radius: number) {
  const origin = latLngToCell(position.latitude, position.longitude, H3_RESOLUTION);
  const center = unitVector(position);
  const intersecting = new Set([origin]);
  const checked = new Set([origin]);
  const contained = boundaryFor(origin).points.every((point) => distanceMeters(position, point) <= radius)
    ? [origin] : [];

  // Les cel·les que toquen el cercle formen un grup connectat. Només revisem les seves veïnes.
  for (const cell of intersecting) {
    const boundary = boundaryFor(cell);
    boundary.neighbors ??= gridDisk(cell, 1);
    for (const id of boundary.neighbors) {
      if (checked.has(id)) continue;
      checked.add(id);
      const { points, vectors } = boundaryFor(id);
      if (points.every((point) => distanceMeters(position, point) <= radius)) {
        intersecting.add(id);
        contained.push(id);
      } else if (vectors.some((point, index) =>
        distanceToEdge(center, point, vectors[(index + 1) % vectors.length]) <= radius,
      )) intersecting.add(id);
    }
  }
  return contained;
}
