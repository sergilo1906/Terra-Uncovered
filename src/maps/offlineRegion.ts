// Converteix un rectangle visible en les tesel·les XYZ que autoritza OpenFreeMap.
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT } from '../utils/geo';

export const offlineMapProvider = 'https://tiles.openfreemap.org';
export const offlineMapAgent = 'TerraUncovered/1.0 (app.terrauncovered.mobile)';
export const offlineMapMaxZoom = 14;
export const offlineTileLimit = 3000;
export const offlineByteLimit = 50_000_000;
// Deixem espai per interrompre una resposta HTTP sense superar el límit del proveïdor.
export const maxOfflineTileBytes = 2_000_000;
export const offlineTransferBudget = offlineByteLimit - maxOfflineTileBytes;
export type OfflineTile = { z: number; x: number; y: number };

export function validOfflineBounds(bounds: Bounds) {
  const { west, east, south, north } = bounds;
  return [west, east, south, north].every(Number.isFinite) &&
    west >= -180 && east <= 180 && east > west &&
    south >= -MERCATOR_LIMIT && north <= MERCATOR_LIMIT && north > south;
}

export function readOfflineBounds(value?: string) {
  if (!value || value.length > 300) return undefined;
  try {
    const bounded = JSON.parse(value) as Bounds;
    if (validOfflineBounds(bounded)) return bounded;
  } catch { /* Ignorarem una ruta o una regió amb coordenades invàlides. */ }
}

function tileCoordinate(longitude: number, latitude: number, zoom: number) {
  const scale = 2 ** zoom;
  const clamp = (value: number) => Math.min(scale - 1, Math.max(0, Math.floor(value)));
  const x = clamp((longitude + 180) * scale / 360);
  const y = clamp((1 - Math.asinh(Math.tan(latitude * Math.PI / 180)) / Math.PI) * scale / 2);
  return { x, y };
}

export function planOfflineTiles(bounds: Bounds, maxZoom: number) {
  if (!validOfflineBounds(bounds) || !Number.isInteger(maxZoom) || maxZoom < 1 || maxZoom > offlineMapMaxZoom) return null;
  const tiles: OfflineTile[] = [];
  for (let z = 0; z <= maxZoom; z++) {
    const first = tileCoordinate(bounds.west, bounds.north, z);
    const last = tileCoordinate(bounds.east, bounds.south, z);
    if (tiles.length + (last.x - first.x + 1) * (last.y - first.y + 1) > offlineTileLimit) return null;
    for (let x = first.x; x <= last.x; x++) for (let y = first.y; y <= last.y; y++) tiles.push({ z, x, y });
  }
  return tiles;
}

export function boundsContain(bounds: Bounds, [longitude, latitude]: readonly [number, number]) {
  return longitude >= bounds.west && longitude <= bounds.east && latitude >= bounds.south && latitude <= bounds.north;
}

// MBTiles numera les files des del sud. OpenFreeMap les numera des del nord.
export const mbtilesRow = (tile: OfflineTile) => 2 ** tile.z - 1 - tile.y;
export const offlineTileKey = ({ z, x, y }: OfflineTile) => `${z}/${x}/${y}`;

export function openFreeMapRevision(value: unknown) {
  if (typeof value !== 'string') return;
  return /^https:\/\/tiles\.openfreemap\.org\/planet\/(\d{8}_\d{6}_pt)\/\{z\}\/\{x\}\/\{y\}\.pbf$/.exec(value)?.[1];
}
