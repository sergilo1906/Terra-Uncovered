// Converteix la vista del mapa en límits de consulta i en una escala llegible.
import type { ViewState } from '@maplibre/maplibre-react-native';
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';
import { worldBounds } from './fog';

export const minZoom = 0;
export const maxZoom = 20;
const equatorMeters = 40_075_016.686;
const tilePoints = 512;
export const atlasViewportPreference = 'atlasViewport';
export type AtlasViewport = Pick<ViewState, 'center' | 'zoom' | 'bearing'>;
export type AtlasArea = Pick<ViewState, 'center' | 'zoom'> & { bounds: Bounds };

// Si només canvia la mida, projectem les cantonades de la càmera plana sense consultar la vista nativa.
export function flatMapBounds({ center: [longitude, latitude], zoom, bearing }: AtlasViewport,
  { width, height }: { width: number; height: number }): ViewState['bounds'] {
  const radians = degreesFromNorth(bearing) * Math.PI / 180;
  const sine = Math.abs(Math.sin(radians));
  const cosine = Math.abs(Math.cos(radians));
  const world = tilePoints * 2 ** zoomStep(zoom, 0);
  const longitudeSpan = 180 * (width * cosine + height * sine) / world;
  const mercatorSpan = Math.PI * (height * cosine + width * sine) / world;
  const centerY = Math.asinh(Math.tan(Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude)) * Math.PI / 180));
  const latitudeAt = (value: number) => Math.atan(Math.sinh(Math.max(-Math.PI, Math.min(Math.PI, value)))) * 180 / Math.PI;
  return [longitudeSpan >= 180 ? -180 : longitude - longitudeSpan, latitudeAt(centerY - mercatorSpan),
    longitudeSpan >= 180 ? 180 : longitude + longitudeSpan, latitudeAt(centerY + mercatorSpan)];
}

export function discoveryBounds(view: Pick<ViewState, 'bounds' | 'zoom'>): Bounds {
  if (view.zoom < 2) return worldBounds;
  const [west, south, east, north] = view.bounds;
  const unwrappedEast = east < west ? east + 360 : east;
  const longitudePadding = (unwrappedEast - west) * 0.45;
  const latitudePadding = (north - south) * 0.45;
  return { west: west - longitudePadding, east: unwrappedEast + longitudePadding, south: south - latitudePadding, north: north + latitudePadding };
}

// Un canvi de mida pot destapar més mapa encara que la càmera continuï al mateix lloc.
export function canReuseAtlasArea(previous: AtlasArea, next: AtlasArea) {
  const width = next.bounds.east - next.bounds.west;
  const height = next.bounds.north - next.bounds.south;
  const previousWidth = previous.bounds.east - previous.bounds.west;
  const previousHeight = previous.bounds.north - previous.bounds.south;
  return Math.abs(previous.zoom - next.zoom) < 0.35 && Math.floor(previous.zoom * 2) === Math.floor(next.zoom * 2) &&
    Math.abs(wrapLongitude(next.center[0] - previous.center[0])) < width / 8 &&
    Math.abs(next.center[1] - previous.center[1]) < height / 8 &&
    Math.abs(width - previousWidth) < width / 8 && Math.abs(height - previousHeight) < height / 8;
}

export function zoomStep(zoom: number, direction: number) {
  const start = Number.isFinite(zoom) ? zoom : minZoom;
  return Math.max(minZoom, Math.min(maxZoom, start + (Number.isFinite(direction) ? direction : 0)));
}

export function degreesFromNorth(bearing: number) {
  return Number.isFinite(bearing) ? ((bearing + 180) % 360 + 360) % 360 - 180 : 0;
}

export function saveableViewport({ center: [longitude, latitude], zoom, bearing }: AtlasViewport) {
  return JSON.stringify([Number(wrapLongitude(longitude).toFixed(5)),
    Number(Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude)).toFixed(5)),
    Number(zoomStep(zoom, 0).toFixed(3)), Number(degreesFromNorth(bearing).toFixed(1))]);
}

export function restoreViewport(value: string | null | undefined): AtlasViewport | undefined {
  if (!value) return;
  try {
    const parts: unknown = JSON.parse(value);
    if (!Array.isArray(parts) || parts.length !== 4 || !parts.every((item) => Number.isFinite(item))) return;
    const [longitude, latitude, zoom, bearing] = parts as [number, number, number, number];
    if (Math.abs(longitude) > 180 || Math.abs(latitude) > MERCATOR_LIMIT + 0.00001 || zoom < minZoom || zoom > maxZoom) return;
    return { center: [longitude, Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude))], zoom, bearing: degreesFromNorth(bearing) };
  } catch { return undefined; }
}

export function atlasScale(latitude: number, zoom: number, maxWidth = 102) {
  if (![latitude, zoom, maxWidth].every(Number.isFinite) || maxWidth <= 0) return { meters: 0, width: 0 };
  const clamped = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude));
  const metersPerPoint = equatorMeters * Math.cos(clamped * Math.PI / 180) / (tilePoints * 2 ** zoomStep(zoom, 0));
  const maxMeters = maxWidth * metersPerPoint;
  if (!Number.isFinite(maxMeters) || maxMeters <= 0) return { meters: 0, width: 0 };
  const unit = 10 ** Math.floor(Math.log10(maxMeters));
  const meters = (maxMeters >= 5 * unit ? 5 : maxMeters >= 2 * unit ? 2 : 1) * unit;
  return { meters, width: meters / metersPerPoint };
}
