// Dibuixa la màscara i fon suaument la boira que acaba de desaparèixer.
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import type { FeatureCollection, LineString } from 'geojson';
import { memo, useEffect, useState } from 'react';
import { atlas } from './atlasPalette';
import type { FogGeometry } from './fog';
import { useReducedMotion } from '../components/useReducedMotion';

const FADE_MS = 680;
const grain = 0.15;

export const FogLayers = memo(function FogLayers({ fog, edge, reveal, anchor, local }: {
  fog: FogGeometry;
  edge: FeatureCollection<LineString>;
  reveal?: { revision: number; geometry: FogGeometry };
  anchor: string;
  local: boolean;
}) {
  const opacity = local ? 0.65 : 1;
  const reduced = useReducedMotion();
  return (
    <>
      <GeoJSONSource id="exploration-fog" data={fog} tolerance={0.1} maxzoom={19}>
        <Layer type="fill" id="atlas-fog" beforeId={anchor} paint={{
          'fill-color': atlas.fog, 'fill-opacity': opacity, 'fill-antialias': false,
        }} />
        <Layer type="fill" id="atlas-fog-paper" beforeId={anchor} paint={{
          'fill-pattern': 'atlas-paper', 'fill-opacity': grain, 'fill-antialias': false,
        }} />
      </GeoJSONSource>
      {edge.features.length > 0 && (
        <GeoJSONSource id="exploration-fog-feather" data={edge} tolerance={0.16} maxzoom={19}>
          <Layer type="line" id="atlas-fog-feather" beforeId={anchor} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{
            'line-color': atlas.fog, 'line-opacity': opacity,
            'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 3.5, 16, 12, 20, 20],
            'line-blur': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 1.5, 16, 5, 20, 9],
          }} />
        </GeoJSONSource>
      )}
      {reveal && !reduced && <RevealFade key={reveal.revision} geometry={reveal.geometry} anchor={anchor} opacity={opacity} />}
    </>
  );
});

function RevealFade({ geometry, anchor, opacity }: { geometry: FogGeometry; anchor: string; opacity: number }) {
  const [state, setState] = useState<'visible' | 'fading' | 'done'>('visible');
  useEffect(() => {
    // El motor natiu interpola l'opacitat sense un render React a cada fotograma.
    const start = setTimeout(() => setState('fading'), 50);
    const end = setTimeout(() => setState('done'), FADE_MS + 120);
    return () => { clearTimeout(start); clearTimeout(end); };
  }, []);
  if (state === 'done') return null;
  const amount = state === 'visible' ? 1 : 0;
  return (
    <GeoJSONSource id="atlas-reveal-fade" data={geometry} tolerance={0.1} maxzoom={19}>
      <Layer type="fill" id="atlas-reveal-color" beforeId={anchor} paint={{
        'fill-opacity-transition': { duration: FADE_MS }, 'fill-color': atlas.fog, 'fill-opacity': amount * opacity, 'fill-antialias': false,
      }} />
      <Layer type="fill" id="atlas-reveal-paper" beforeId={anchor} paint={{
        'fill-opacity-transition': { duration: FADE_MS }, 'fill-pattern': 'atlas-paper', 'fill-opacity': amount * grain, 'fill-antialias': false,
      }} />
    </GeoJSONSource>
  );
}
