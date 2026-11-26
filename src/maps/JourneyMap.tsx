// Dibuixa el recorregut registrat sobre l'atles sense obrir territori nou.
import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { palette } from '../components/theme';
import { useExploration } from '../services/ExplorationProvider';
import type { Bounds, RoutePoint } from '../types/exploration';
import { AtlasAttribution } from './AtlasHud';
import { localAtlas, makeAtlasStyle, offlineFogAnchor, onlineFogAnchor } from './atlasStyle';
import { FogLayers } from './FogLayers';
import { worldBounds } from './fog';
import { journeyGeometry } from './journeyGeometry';
import { useFog } from './useFog';
import { useAtlasMode } from './useAtlasMode';
import { discoveryBounds } from './viewport';

const images = { 'atlas-paper': require('../../assets/map-paper.png') };

export function JourneyMap({ points }: { points: RoutePoint[] }) {
  const { t, lang, scope, fogEpoch, fogUpdate } = useExploration();
  const { local, setFailed } = useAtlasMode();
  const style = useMemo(() => makeAtlasStyle(lang), [lang]);
  const route = useMemo(() => journeyGeometry(points), [points]);
  const [viewport, setViewport] = useState<{ bounds: Bounds; zoom: number }>({ bounds: worldBounds, zoom: 0 });
  const { fog } = useFog(viewport.bounds, viewport.zoom, scope, fogEpoch, fogUpdate);
  return (
    <View style={styles.container}>
      <Map key={local ? 'world' : lang} style={StyleSheet.absoluteFill} androidView="texture"
        mapStyle={local ? localAtlas : style} accessibilityLabel={t.journeyMap} logo={false} attribution={false}
        dragPan touchZoom doubleTapZoom touchPitch={false}
        onDidFailLoadingMap={() => { if (!local) setFailed(true); }}
        onRegionDidChange={({ nativeEvent }) => setViewport({ bounds: discoveryBounds(nativeEvent), zoom: nativeEvent.zoom })}>
        <Camera initialViewState={route.view} maxZoom={20} />
        <Images images={images} />
        <FogLayers fog={fog} anchor={local ? offlineFogAnchor : onlineFogAnchor} local={local} />
        <GeoJSONSource id="journal-trail" data={route.geometry} tolerance={0.15}>
          <Layer id="journal-trail-casing" type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': palette.panel, 'line-width': 6 }} />
          <Layer id="journal-trail-line" type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': palette.rust, 'line-width': 3 }} />
          <Layer id="journal-trail-points" type="circle"
            paint={{ 'circle-color': palette.rust, 'circle-radius': 5, 'circle-stroke-color': palette.panel, 'circle-stroke-width': 2 }} />
        </GeoJSONSource>
      </Map>
      <View style={styles.credits}><AtlasAttribution /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 280, backgroundColor: palette.fog, borderWidth: 1, borderColor: palette.border, borderRadius: 8, overflow: 'hidden' },
  credits: { position: 'absolute', right: 4, bottom: 4, maxWidth: '94%' },
});
