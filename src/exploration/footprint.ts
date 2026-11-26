// Troba les cel·les H3 que toquen el cercle de descobriment i en calcula l'àrea real.
import { cellArea, cellToBoundary, cellToLatLng, gridDisk, latLngToCell, polygonToCellsExperimental, POLYGON_TO_CELLS_FLAGS, UNITS } from 'h3-js';
import type { Cell, Coordinate } from '../types/exploration';
import { EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';
import { EXPLORATION_RADIUS_METERS, H3_RESOLUTION } from './config';
import { distanceToEdge, unitVector } from './sphere';

export function describeCell(id: string): Cell {
  const [latitude, longitude] = cellToLatLng(id);
  return { id, latitude, longitude, area: cellArea(id, UNITS.m2) };
}

function circleBoundary(position: Coordinate, meters: number): [number, number][] {
  const rad = Math.PI / 180;
  const latitude = position.latitude * rad;
  const angle = meters / EARTH_RADIUS_METERS;
  const sinLatitude = Math.sin(latitude);
  const cosLatitude = Math.cos(latitude);
  const sinAngle = Math.sin(angle);
  const cosAngle = Math.cos(angle);
  // Amb 360 vores, el polígon queda a menys de mig metre del cercle de 10 km.
  return Array.from({ length: 360 }, (_, step) => {
    const direction = step * rad;
    const nextLat = Math.asin(sinLatitude * cosAngle + cosLatitude * sinAngle * Math.cos(direction));
    const longitude = position.longitude + Math.atan2(Math.sin(direction) * sinAngle * cosLatitude,
      cosAngle - sinLatitude * Math.sin(nextLat)) / rad;
    return [nextLat / rad, wrapLongitude(longitude)];
  });
}

export function cellsInFootprint(position: Coordinate, radius = EXPLORATION_RADIUS_METERS) {
  // La cerca d'H3 és més ràpida per a discos grans. Als pols usem la prova esfèrica de vores.
  if (radius >= 500 && Math.abs(position.latitude) < 89) {
    return polygonToCellsExperimental(circleBoundary(position, radius), H3_RESOLUTION, POLYGON_TO_CELLS_FLAGS.containmentOverlapping);
  }
  const origin = latLngToCell(position.latitude, position.longitude, H3_RESOLUTION);
  const center = unitVector(position);
  const chosen = new Set([origin]);
  const checked = new Set([origin]);

  // Les cel·les que toquen el cercle formen un grup connectat. Només revisem les seves veïnes.
  for (const cell of chosen) {
    for (const id of gridDisk(cell, 1)) {
      if (checked.has(id)) continue;
      checked.add(id);
      const boundary = cellToBoundary(id).map(([latitude, longitude]) => unitVector({ latitude, longitude }));
      if (boundary.some((point, index) =>
        distanceToEdge(center, point, boundary[(index + 1) % boundary.length]) <= radius,
      )) chosen.add(id);
    }
  }
  return [...chosen];
}
