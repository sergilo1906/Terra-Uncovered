// Converteix la vista del mapa en límits de consulta i en una escala llegible.
import type { ViewState } from '@maplibre/maplibre-react-native';
import type { Bounds } from '../types/exploration';
import { MERCATOR_LIMIT } from '../utils/geo';
import { worldBounds } from './fog';

export const minZoom = 0;
export const maxZoom = 20;
const equatorMeters = 40_075_016.686;
const tilePoints = 512;

export function discoveryBounds(view: Pick<ViewState, 'bounds' | 'zoom'>): Bounds {
  if (view.zoom < 2) return worldBounds;
  const [west, south, east, north] = view.bounds;
  const unwrappedEast = east < west ? east + 360 : east;
  const longitudePadding = (unwrappedEast - west) * 0.45;
  const latitudePadding = (north - south) * 0.45;
  return { west: west - longitudePadding, east: unwrappedEast + longitudePadding, south: south - latitudePadding, north: north + latitudePadding };
}

export function zoomStep(zoom: number, direction: number) {
  return Math.max(minZoom, Math.min(maxZoom, zoom + direction));
}

export function degreesFromNorth(bearing: number) {
  return ((bearing + 180) % 360 + 360) % 360 - 180;
}

export function atlasScale(latitude: number, zoom: number, maxWidth = 102) {
  const clamped = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude));
  const metersPerPoint = equatorMeters * Math.cos(clamped * Math.PI / 180) / (tilePoints * 2 ** zoom);
  const maxMeters = maxWidth * metersPerPoint;
  const unit = 10 ** Math.floor(Math.log10(maxMeters));
  const meters = (maxMeters >= 5 * unit ? 5 : maxMeters >= 2 * unit ? 2 : 1) * unit;
  return { meters, width: meters / metersPerPoint };
}
