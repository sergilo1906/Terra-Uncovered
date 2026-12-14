// El segell GPS és l'última capa del mapa. La seva geometria no s'envia al motor d'exploració.
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import type { Feature, Point } from 'geojson';
import { memo, useMemo } from 'react';
import { mapPaletteV2 } from '../design/tokens';
import type { Fix } from '../types/exploration';
import { atlas } from './atlasPalette';
import { accuracyCircle, positionAppearance } from './positionOverlay';

export const AtlasPositionLayer = memo(function AtlasPositionLayer({ fix, stale, approximate, bearing }: {
  fix: Fix | null; stale: boolean; approximate: boolean; bearing?: number;
}) {
  const appearance = positionAppearance(fix, stale, approximate);
  const marker = useMemo<Feature<Point> | undefined>(() => fix && appearance !== 'unavailable' ? {
    type: 'Feature',
    properties: { bearing: bearing ?? 0 },
    geometry: { type: 'Point', coordinates: [fix.longitude, fix.latitude] },
  } : undefined, [fix, appearance, bearing]);
  const accuracy = useMemo(() => fix && (appearance === 'live' || appearance === 'approximate') ? accuracyCircle(fix) : undefined,
    [fix, appearance]);
  if (!marker) return null;
  const live = appearance === 'live';
  const color = live ? atlas.red : appearance === 'approximate' ? mapPaletteV2.historicalMemory : atlas.fogDeep;
  return <>
    {!!accuracy?.features.length && <GeoJSONSource id="atlas-gps-accuracy-source" data={accuracy}>
      <Layer id="atlas-gps-accuracy-wash" type="fill" minzoom={8} paint={{ 'fill-color': color, 'fill-opacity': 0.13 }} />
      <Layer id="atlas-gps-accuracy-ring" type="line" minzoom={8}
        paint={{ 'line-color': color, 'line-opacity': 0.8, 'line-width': 1.15, 'line-dasharray': [2, 2.5] }} />
    </GeoJSONSource>}
    <GeoJSONSource id="exploration-position" data={marker}>
      {/* MapLibre filtra les capes absents. La clau manté la identitat quan el rumb apareix o desapareix. */}
      {live && bearing !== undefined && <Layer key="atlas-gps-course" type="symbol" id="atlas-gps-course" layout={{
        'icon-image': 'atlas-course', 'icon-rotate': ['get', 'bearing'], 'icon-rotation-alignment': 'map',
        'icon-size': 0.80, 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      }} />}
      <Layer key="atlas-gps-contrast" type="circle" id="atlas-gps-contrast" paint={{ 'circle-color': atlas.light, 'circle-radius': 10,
        'circle-stroke-width': 1, 'circle-stroke-color': atlas.ink }} />
      <Layer key="atlas-gps-seal" type="circle" id="atlas-gps-seal" paint={{ 'circle-color': live ? color : atlas.light,
        'circle-radius': live ? 6.8 : 5, 'circle-stroke-color': color, 'circle-stroke-width': live ? 0 : 1.8 }} />
      {live && <Layer key="atlas-gps-mark" type="symbol" id="atlas-gps-mark" layout={{
        'icon-image': 'atlas-location', 'icon-size': 0.40, 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      }} />}
    </GeoJSONSource>
  </>;
});
