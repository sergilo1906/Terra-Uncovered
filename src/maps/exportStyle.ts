// Construeix una postal local sense enviar la posició ni els marcadors al motor d'exportació.
import type { FeatureCollection, Polygon } from 'geojson';
import { boundaryFor } from '../exploration/places';
import type { VisitedPlace } from '../types/exploration';
import { atlas } from './atlasPalette';
import { makeLocalAtlasStyle, offlineFogAnchor } from './atlasStyle';
import type { FogGeometry } from './fog';

export function shareAtlasStyle(detail: { fog: FogGeometry } | { countries: VisitedPlace[] }) {
  const style = makeLocalAtlasStyle();
  // La postal només té cartografia Natural Earth inclosa a l'aplicació; funciona sense Internet.
  style.sources = { ...style.sources };
  style.layers = style.layers.filter((layer) => layer.type !== 'symbol' && layer.id !== 'atlas-paper-grain');
  const anchor = style.layers.findIndex(({ id }) => id === offlineFogAnchor);
  if ('fog' in detail) {
    style.sources.cover = { type: 'geojson', data: detail.fog, tolerance: 0.1, maxzoom: 19 };
    style.layers.splice(anchor, 0, { id: 'unexplored', source: 'cover', type: 'fill',
      paint: { 'fill-color': atlas.fog, 'fill-opacity': 0.78, 'fill-antialias': false } });
  } else {
    const regions: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
    for (const country of detail.countries) {
      if (country.kind !== 'country') continue;
      for (const [, , , , rings] of boundaryFor(country)?.polygons ?? []) {
        regions.features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon',
          coordinates: rings.map((ring) => Array.from({ length: ring.length / 2 }, (_, index) => ring.slice(index * 2, index * 2 + 2))) } });
      }
    }
    style.sources.visitedCountries = { type: 'geojson', data: regions };
    style.layers.splice(anchor, 0, { id: 'stamps', source: 'visitedCountries', type: 'fill',
      paint: { 'fill-color': atlas.paper, 'fill-opacity': 0.95 } });
    const land = style.layers.find((layer) => layer.type === 'fill' && layer.id === 'atlas-local-land');
    if (land?.type === 'fill') land.paint = { ...land.paint, 'fill-color': atlas.fog };
  }
  return style;
}
