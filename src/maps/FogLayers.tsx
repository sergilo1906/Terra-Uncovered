// Dibuixa la màscara i fon suaument la boira que acaba de desaparèixer.
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { palette } from '../components/theme';
import type { FogGeometry } from './fog';

const FADE_MS = 620;

export function FogLayers({ fog, reveal, anchor, local }: {
  fog: FogGeometry;
  reveal?: { revision: number; geometry: FogGeometry };
  anchor: string;
  local: boolean;
}) {
  const opacity = local ? 0.59 : 1;
  return (
    <>
      <GeoJSONSource id="exploration-fog" data={fog} tolerance={0.1} maxzoom={19}>
        <Layer type="fill" id="atlas-fog" beforeId={anchor} paint={{
          'fill-color': palette.fog, 'fill-opacity': opacity, 'fill-antialias': false,
        }} />
        <Layer type="fill" id="atlas-fog-paper" beforeId={anchor} paint={{
          'fill-pattern': 'atlas-paper', 'fill-opacity': 0.17, 'fill-antialias': false,
        }} />
      </GeoJSONSource>
      {reveal && <RevealFade key={reveal.revision} geometry={reveal.geometry} anchor={anchor} opacity={opacity} />}
    </>
  );
}

function RevealFade({ geometry, anchor, opacity }: { geometry: FogGeometry; anchor: string; opacity: number }) {
  const [amount, setAmount] = useState(1);
  useEffect(() => {
    let first: number | undefined;
    let frame: number;
    function tick(now: number) {
      first ??= now;
      const remaining = Math.max(0, 1 - (now - first) / FADE_MS);
      setAmount(remaining * remaining);
      if (remaining > 0) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  if (amount === 0) return null;
  return (
    <GeoJSONSource id="atlas-reveal-fade" data={geometry} tolerance={0.1} maxzoom={19}>
      <Layer type="fill" id="atlas-reveal-color" beforeId={anchor} paint={{
        'fill-color': palette.fog, 'fill-opacity': amount * opacity, 'fill-antialias': false,
      }} />
      <Layer type="fill" id="atlas-reveal-paper" beforeId={anchor} paint={{
        'fill-pattern': 'atlas-paper', 'fill-opacity': amount * 0.17, 'fill-antialias': false,
      }} />
    </GeoJSONSource>
  );
}
