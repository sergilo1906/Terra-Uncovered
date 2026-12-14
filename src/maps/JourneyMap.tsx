// Dibuixa el recorregut registrat sobre l'atles sense obrir territori nou.
import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useExploration } from '../services/ExplorationProvider';
import type { Bounds, RoutePoint } from '../types/exploration';
import { AtlasAttribution } from './AtlasHud';
import { atlas, atlasImages } from './atlasPalette';
import { makeAtlasStyle, makeLocalAtlasStyle, offlineFogAnchor, onlineFogAnchor } from './atlasStyle';
import { FogLayers } from './FogLayers';
import { worldBounds } from './fog';
import { journeyGeometry } from './journeyGeometry';
import { useFog } from './useFog';
import { useAtlasMode } from './useAtlasMode';
import { worldLabelBand } from './atlasWorld';
import { WorldLabels } from './WorldLabels';
import { discoveryBounds } from './viewport';

export function JourneyMap({ points, interactive = true }: { points: RoutePoint[]; interactive?: boolean }) {
  const { t, lang, scope, fogEpoch, fogUpdate, localAtlasOnly, appActive } = useExploration();
  const { local, setFailed } = useAtlasMode(localAtlasOnly);
  const style = useMemo(() => makeAtlasStyle(lang), [lang]);
  const localStyle = useMemo(() => makeLocalAtlasStyle(), []);
  const route = useMemo(() => journeyGeometry(points), [points]);
  const [viewport, setViewport] = useState<{ bounds: Bounds; zoom: number }>({ bounds: worldBounds, zoom: 0 });
  // La línia del diari ve dels punts desats i la boira es llegeix del territori permanent.
  const { fog, edge } = useFog(viewport.bounds, viewport.zoom, scope, fogEpoch, fogUpdate, undefined, appActive);
  return (
    <View style={styles.container}>
      <Map key={`${local}:${lang}`} style={StyleSheet.absoluteFill} androidView="texture"
        mapStyle={local ? localStyle : style} accessibilityLabel={t.journeyMap} logo={false} attribution={false}
        dragPan={interactive} touchZoom={interactive} doubleTapZoom={interactive} touchRotate={interactive} touchPitch={false}
        onDidFailLoadingMap={() => { if (!local) setFailed(true); }}
        onRegionDidChange={({ nativeEvent }) => setViewport({ bounds: discoveryBounds(nativeEvent), zoom: nativeEvent.zoom })}>
        <Camera initialViewState={route.view} maxZoom={20} />
        <Images images={atlasImages} />
        <FogLayers fog={fog} edge={edge} anchor={local ? offlineFogAnchor : onlineFogAnchor} animations={false} />
        <WorldLabels band={worldLabelBand(viewport.bounds === worldBounds ? route.view.zoom : viewport.zoom)} lang={lang} />
        <GeoJSONSource id="journal-trail" data={route.geometry} tolerance={0.15}>
          <Layer id="journal-trail-casing" type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': atlas.light, 'line-width': 6 }} />
          <Layer id="journal-trail-line" type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': atlas.red, 'line-width': 3 }} />
          <Layer id="journal-trail-points" type="circle"
            paint={{ 'circle-color': atlas.red, 'circle-radius': 5, 'circle-stroke-color': atlas.light, 'circle-stroke-width': 2 }} />
        </GeoJSONSource>
      </Map>
      <View style={styles.credits}><AtlasAttribution /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 280, backgroundColor: atlas.fog, borderWidth: 1, borderColor: atlas.relief, borderRadius: 8, overflow: 'hidden' },
  credits: { position: 'absolute', right: 4, bottom: 4, maxWidth: '94%' },
});
