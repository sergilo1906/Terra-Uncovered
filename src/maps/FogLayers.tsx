// Dibuixa la màscara i fon suaument la boira que acaba de desaparèixer.
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import type { FeatureCollection, LineString } from 'geojson';
import type { MultiPolygon } from 'polygon-clipping';
import { memo, useEffect, useMemo, useState } from 'react';
import { atlas } from './atlasPalette';
import type { FogGeometry } from './fog';
import { useReducedMotion } from '../components/useReducedMotion';
import { revealTerritories } from './unlockGeometry';

const FADE_MS = 680;
const grain = 0.11;

export const FogLayers = memo(function FogLayers({ fog, edge, reveal, tint, reward, anchor, animations, celebration, national }: {
  fog: FogGeometry;
  edge: FeatureCollection<LineString>;
  reveal?: { revision: number; geometry: FogGeometry };
  tint?: FogGeometry;
  reward?: MultiPolygon;
  anchor: string;
  animations: boolean;
  celebration?: FogGeometry;
  national?: boolean;
}) {
  const reduced = useReducedMotion();
  const transition = useMemo(() => {
    if (!reveal || reduced || !animations) return;
    if (!reward?.length) return { fog: reveal.geometry, tint: undefined };
    try { return revealTerritories(reveal.geometry, reward); }
    catch { return undefined; }
  }, [reveal, reward, reduced, animations]);
  return (
    <>
      <GeoJSONSource id="exploration-fog" data={fog} tolerance={0.1} maxzoom={19}>
        <Layer type="fill" id="atlas-fog" beforeId={anchor} paint={{
          'fill-color': atlas.fog, 'fill-opacity': 1, 'fill-antialias': false,
        }} />
        <Layer type="fill" id="atlas-fog-paper" beforeId={anchor} paint={{
          'fill-pattern': 'atlas-paper', 'fill-opacity': grain, 'fill-antialias': false,
        }} />
      </GeoJSONSource>
      {!!tint?.features.length && <GeoJSONSource id="territorial-reward" data={tint} tolerance={0.1} maxzoom={19}>
        <Layer type="fill" id="atlas-territorial-sepia" beforeId={anchor}
          paint={{ 'fill-color': atlas.reward, 'fill-opacity': 0.67, 'fill-antialias': false }} />
        <Layer type="fill" id="atlas-territorial-paper" beforeId={anchor}
          paint={{ 'fill-pattern': 'atlas-paper', 'fill-opacity': 0.13, 'fill-antialias': false }} />
      </GeoJSONSource>}
      {edge.features.length > 0 && (
        <GeoJSONSource id="exploration-fog-feather" data={edge} tolerance={0.16} maxzoom={19}>
          <Layer type="line" id="atlas-fog-feather" beforeId={anchor} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{
            'line-color': atlas.fogDeep, 'line-opacity': 0.35,
            'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 3, 16, 11, 20, 22],
            'line-blur': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 2, 16, 6, 20, 10],
          }} />
        </GeoJSONSource>
      )}
      {transition && (transition.fog.features.length > 0 || transition.tint?.features.length) &&
        <RevealFade key={reveal?.revision} fog={transition.fog} tint={transition.tint} anchor={anchor} />}
      {!!celebration?.features.length && animations && !reduced && <AwardFade key={celebration.features[0].geometry.coordinates[0][0].join(':')}
        area={celebration} national={national} anchor={anchor} />}
    </>
  );
});

function useFade(duration: number) {
  const [state, setState] = useState<'visible' | 'fading' | 'done'>('visible');
  useEffect(() => {
    // El motor natiu interpola l'opacitat sense un render React a cada fotograma.
    const start = setTimeout(() => setState('fading'), 50);
    const end = setTimeout(() => setState('done'), duration + 120);
    return () => { clearTimeout(start); clearTimeout(end); };
  }, [duration]);
  return state;
}

function RevealFade({ fog, tint, anchor }: { fog: FogGeometry; tint?: FogGeometry; anchor: string }) {
  const state = useFade(FADE_MS);
  if (state === 'done') return null;
  const amount = state === 'visible' ? 1 : 0;
  return (
    <>
    {!!fog.features.length && <GeoJSONSource id="atlas-reveal-fade" data={fog} tolerance={0.1} maxzoom={19}>
      <Layer type="fill" id="atlas-reveal-color" beforeId={anchor} paint={{
        'fill-opacity-transition': { duration: FADE_MS }, 'fill-color': atlas.fog, 'fill-opacity': amount, 'fill-antialias': false,
      }} />
      <Layer type="fill" id="atlas-reveal-paper" beforeId={anchor} paint={{
        'fill-opacity-transition': { duration: FADE_MS }, 'fill-pattern': 'atlas-paper', 'fill-opacity': amount * grain, 'fill-antialias': false,
      }} />
    </GeoJSONSource>}
    {!!tint?.features.length && <GeoJSONSource id="atlas-reveal-sepia" data={tint} tolerance={0.1} maxzoom={19}>
      <Layer type="fill" id="atlas-reveal-sepia-color" beforeId={anchor} paint={{
        'fill-opacity-transition': { duration: FADE_MS }, 'fill-color': atlas.reward, 'fill-opacity': amount * 0.67, 'fill-antialias': false,
      }} />
    </GeoJSONSource>}
    </>
  );
}

function AwardFade({ area, national, anchor }: { area: FogGeometry; national?: boolean; anchor: string }) {
  const duration = national ? 2100 : 1150;
  const state = useFade(duration);
  if (state === 'done') return null;
  const amount = state === 'visible' ? 1 : 0;
  return <GeoJSONSource id="atlas-award-fade" data={area} tolerance={0.18} maxzoom={19}>
    <Layer type="fill" id="atlas-award-wash" beforeId={anchor} paint={{
      'fill-color': atlas.fog, 'fill-opacity': amount, 'fill-antialias': false, 'fill-opacity-transition': { duration },
    }} />
    <Layer type="line" id="atlas-award-ink" beforeId={anchor} paint={{
      'line-color': atlas.gold, 'line-width': national ? 2.7 : 1.5,
      'line-opacity': amount * 0.8, 'line-opacity-transition': { duration },
    }} />
  </GeoJSONSource>;
}
