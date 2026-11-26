// Converteix coordenades a tessel·les Mercator i a claus que SQLite pot indexar.
import type { Bounds, Coordinate } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from './geo';

export interface SpatialTile {
  x: number;
  y: number;
  z: number;
  key: string;
  bounds: Bounds;
}

const indexZoom = 16;
const rad = Math.PI / 180;

function latitudeRow(latitude: number, size: number) {
  const clamped = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude));
  const projected = (1 - Math.asinh(Math.tan(clamped * rad)) / Math.PI) / 2;
  return Math.max(0, Math.min(size - 1, Math.floor(projected * size)));
}

function edgeLatitude(y: number, size: number) {
  if (y === 0) return MERCATOR_LIMIT;
  if (y === size) return -MERCATOR_LIMIT;
  return Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) / rad;
}

function tileKey(x: number, y: number, z: number) {
  let key = '';
  for (let bit = z - 1; bit >= 0; bit--) key += String(((x >> bit) & 1) + (((y >> bit) & 1) << 1));
  return key;
}

export function spatialKey({ latitude, longitude }: Coordinate) {
  const size = 2 ** indexZoom;
  const x = Math.min(size - 1, Math.floor((wrapLongitude(longitude) + 180) / 360 * size));
  return tileKey(x, latitudeRow(latitude, size), indexZoom);
}

function tile(x: number, y: number, z: number): SpatialTile {
  const size = 2 ** z;
  return {
    x, y, z,
    key: tileKey(x, y, z),
    bounds: {
      west: x * 360 / size - 180,
      east: (x + 1) * 360 / size - 180,
      south: edgeLatitude(y + 1, size),
      north: edgeLatitude(y, size),
    },
  };
}

function tileRange(bounds: Bounds, z: number) {
  const size = 2 ** z;
  const width = 360 / size;
  const west = Math.floor((bounds.west + 180) / width);
  const east = Math.min(west + size - 1, Math.max(west, Math.ceil((bounds.east + 180) / width) - 1));
  const north = latitudeRow(bounds.north, size);
  const south = latitudeRow(bounds.south, size);
  return { size, west, east, north, south };
}

export function countTiles(bounds: Bounds, z: number) {
  const { west, east, north, south } = tileRange(bounds, z);
  return (east - west + 1) * (south - north + 1);
}

export function fogPlan(bounds: Bounds, zoom: number) {
  let level = Math.min(indexZoom, Math.max(2, Math.floor(zoom)));
  while (level > 2 && countTiles(bounds, level) > 24) level--;
  return tilesInBounds(bounds, level);
}

export function tilesInBounds(bounds: Bounds, z: number) {
  const { size, west, east, north, south } = tileRange(bounds, z);
  const tiles: SpatialTile[] = [];
  for (let y = north; y <= south; y++) {
    for (let x = west; x <= east; x++) tiles.push(tile(((x % size) + size) % size, y, z));
  }
  return tiles;
}

export function childTiles({ x, y, z }: SpatialTile) {
  return [tile(2 * x, 2 * y, z + 1), tile(2 * x + 1, 2 * y, z + 1), tile(2 * x, 2 * y + 1, z + 1), tile(2 * x + 1, 2 * y + 1, z + 1)];
}

export function padForCellOverlap(bounds: Bounds): Bounds {
  // Una cel·la pot tocar la tessel·la encara que el seu centre quedi fora.
  const latitude = Math.min(89, Math.max(Math.abs(bounds.north), Math.abs(bounds.south)));
  const latMargin = 0.0012;
  const lngMargin = latMargin / Math.cos(latitude * rad);
  return {
    west: bounds.west - lngMargin, east: bounds.east + lngMargin,
    south: bounds.south - latMargin, north: bounds.north + latMargin,
  };
}
