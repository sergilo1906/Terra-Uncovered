// Construeix una postal local sense enviar la posició ni els marcadors al motor d'exportació.
import type { FeatureCollection, Polygon } from 'geojson';
import type { MultiPolygon } from 'polygon-clipping';
import { boundaryFor } from '../exploration/places';
import type { VisitedPlace } from '../types/exploration';
import { atlas } from './atlasPalette';
import { makeLocalAtlasStyle, offlineFogAnchor } from './atlasStyle';
import type { FogGeometry } from './fog';

export function shareAtlasStyle(detail: { fog: FogGeometry } | { territory: MultiPolygon; legacyCountries?: VisitedPlace[] } |
  { route: FeatureCollection }) {
  const style = makeLocalAtlasStyle();
  // La postal només té cartografia Natural Earth inclosa a l'aplicació; funciona sense Internet.
  style.sources = { ...style.sources };
  style.layers = style.layers.filter((layer) => layer.type !== 'symbol' && layer.id !== 'atlas-paper-grain');
  const anchor = style.layers.findIndex(({ id }) => id === offlineFogAnchor);
  if ('fog' in detail) {
    style.sources.cover = { type: 'geojson', data: detail.fog, tolerance: 0.1, maxzoom: 19 };
    style.layers.splice(anchor, 0, { id: 'unexplored', source: 'cover', type: 'fill',
      paint: { 'fill-color': atlas.fog, 'fill-opacity': 0.78, 'fill-antialias': false } });
  } else if ('route' in detail) {
    style.sources.journey = { type: 'geojson', data: detail.route };
    style.layers.push({ id: 'journey-paper-edge', source: 'journey', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': atlas.light, 'line-width': 9 } },
    { id: 'journey-ink', source: 'journey', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': atlas.red, 'line-width': 4.5 } },
    { id: 'journey-points', source: 'journey', type: 'circle', paint: {
      'circle-color': atlas.red, 'circle-radius': 5, 'circle-stroke-color': atlas.light, 'circle-stroke-width': 2,
    } });
  } else {
    const regions: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
    for (const polygon of detail.territory) {
      regions.features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: polygon } });
    }
    for (const country of detail.legacyCountries ?? []) {
      if (country.kind !== 'country') continue;
      for (const [, , , , rings] of boundaryFor(country)?.polygons ?? []) {
        regions.features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon',
          coordinates: rings.map((ring) => Array.from({ length: ring.length / 2 }, (_, index) => ring.slice(index * 2, index * 2 + 2))) } });
      }
    }
    style.sources.visitedCountries = { type: 'geojson', data: regions };
    style.layers.splice(anchor, 0, { id: 'stamps', source: 'visitedCountries', type: 'fill', paint: { 'fill-color': atlas.paper } });
    style.layers.push({ id: 'stamp-ink', source: 'visitedCountries', type: 'line',
      paint: { 'line-color': atlas.red, 'line-width': 1.8, 'line-opacity': 0.85 } });
    const land = style.layers.find((layer) => layer.type === 'fill' && layer.id === 'atlas-local-land');
    if (land?.type === 'fill') land.paint = { ...land.paint, 'fill-color': atlas.fog };
  }
  return style;
}
