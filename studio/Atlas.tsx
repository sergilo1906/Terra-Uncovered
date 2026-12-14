// Atles il·lustratiu amb càmera i capes locals. Cap gest crea descobriments.
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Badge, Button, IconButton, Type } from '../src/components/v2/Primitives';
import { Overlay, StateBlock, TrackingIndicator } from '../src/components/v2/Surfaces';
import { useDesignTheme } from '../src/design/ThemeContext';
import { brandPalette, layoutV2, mapPaletteV2, radiusV2, spaceV2 } from '../src/design/tokens';
import type { Copy } from './copy';

export const chart = require('./art/coast.png');
export type MapVariant = 'clean' | 'recent' | 'follow' | 'territory' | 'permission' | 'offline' | 'history';
export const variants: MapVariant[] = ['clean', 'recent', 'follow', 'territory', 'permission', 'offline', 'history'];

export function Atlas({ copy: t, variant, setVariant, open, first = false }: {
  copy: Copy; variant: MapVariant; setVariant: (v: MapVariant) => void; first?: boolean;
  open: (flow: 'camera' | 'recent' | 'permissions' | 'search') => void;
}) {
  const { colors, previewScale } = useDesignTheme();
  const { fontScale } = useWindowDimensions();
  const largerText = fontScale * previewScale > 1.4;
  const [zoom, setZoom] = useState(1);
  const [layers, showLayers] = useState(false);
  const historical = variant === 'history';
  const located = variant !== 'permission' && !historical;
  const label = variant === 'offline' ? t.offline : variant === 'permission' ? t.allowDenied
    : historical ? t.history : first ? t.first : variant === 'follow' ? t.follow : t.status;
  const title = variant === 'territory' ? t.place : first ? t.first : t.coast;
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
    <View style={[s.map, { minHeight: largerText ? 510 : 420 }]}>
      <Image source={chart} accessible={false} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale: zoom }] }]} />
      {colors.mode === 'dark' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#211C1733' }]} />}
      <View style={s.top}>
        <TrackingIndicator label={label} state={variant === 'permission' || variant === 'offline' ? 'issue' : located ? 'active' : 'idle'} />
      </View>
      <View style={s.tools}>
        <IconButton icon="search" label={t.search} onPress={() => open('search')} floating />
        <IconButton icon="layers" label={t.layers} onPress={() => showLayers(true)} floating />
        <IconButton icon="compass" label={t.north} onPress={() => { setZoom(1); setVariant('clean'); }} floating />
        <IconButton icon="locate" label={t.look} selected={variant === 'follow'}
          onPress={() => located ? (setZoom(1.2), setVariant('follow')) : open('permissions')} floating />
      </View>
      {!largerText && <>
        <Type variant="cartographic" style={s.sea}>{t.sea}</Type>
        <Type variant="cartographic" style={s.cape}>{t.cape}</Type>
      </>}
      {located && <View pointerEvents="none" style={s.halo}><View style={s.pin} /></View>}
      {historical && <View style={s.halo}><IconButton icon="photo" label={t.history} onPress={() => open('recent')} /></View>}
      <View style={s.zoom}>
        <IconButton icon="minus" label={t.zoomOut} disabled={zoom <= 1} onPress={() => setZoom(Math.max(1, zoom - .2))} floating />
        <IconButton icon="plus" label={t.zoomIn} disabled={zoom >= 1.59} onPress={() => setZoom(Math.min(1.6, zoom + .2))} floating />
      </View>
    </View>
    <View style={[s.context, { backgroundColor: colors.bgPrimary }]}>
      {variant === 'permission'
        ? <StateBlock title={t.allowDenied} detail={t.allowDeniedCopy} kind="permission" action={t.denied} onAction={() => open('permissions')} />
        : variant === 'offline' ? <StateBlock title={t.offline} detail={t.offlineCopy} kind="offline" action={t.layers} onAction={() => showLayers(true)} /> : <>
          <View style={s.contextHeading}>
            <View style={{ flex: 1 }}><Type variant="label" tone="accentEditorial">{variant === 'territory' ? t.aboutMap : t.tabsMap}</Type>
              <Type variant="titlePrimary" header>{title}</Type></View>
            <IconButton icon="camera" label={t.camera} onPress={() => open('camera')} />
          </View>
          <Type tone="textSecondary">{variant === 'territory' ? t.aim : first ? t.firstCopy : historical ? t.memoryDates : t.recentCopy}</Type>
          {variant !== 'clean' && !first &&
            <Button icon="stamp" label={t.recent} variant="secondary" onPress={() => open('recent')} />}
        </>}
    </View>
    {layers && <Overlay title={t.layers} closeLabel={t.close} onClose={() => showLayers(false)} sheet>
      {(['physical', 'rewards', 'history', 'marker'] as const).map((layer, index) =>
        <Button key={layer} label={t[layer]} variant="secondary" onPress={() => {
          setVariant((['clean', 'territory', 'history', 'territory'] as const)[index]); showLayers(false);
        }} />)}
      <Badge label={t.demo} icon="map" />
    </Overlay>}
  </ScrollView>;
}

const s = StyleSheet.create({
  map: { position: 'relative', overflow: 'hidden', flex: 1, backgroundColor: mapPaletteV2.ocean },
  top: { position: 'absolute', top: spaceV2.lg, left: spaceV2.lg, right: 72 },
  tools: { position: 'absolute', top: spaceV2.lg, right: spaceV2.lg, gap: spaceV2.sm },
  zoom: { position: 'absolute', bottom: spaceV2.lg, left: spaceV2.lg, flexDirection: 'row', gap: spaceV2.sm },
  sea: { position: 'absolute', top: '59%', left: '12%', color: '#253F40', fontStyle: 'italic', fontSize: 16 },
  cape: { position: 'absolute', top: '55%', left: '44%', color: mapPaletteV2.labelInk },
  halo: { position: 'absolute', left: '56%', top: '46%', width: 52, height: 52, borderRadius: radiusV2.pill,
    alignItems: 'center', justifyContent: 'center', backgroundColor: mapPaletteV2.accuracyHalo },
  pin: { width: 17, height: 17, borderRadius: radiusV2.pill, backgroundColor: mapPaletteV2.livePosition,
    borderWidth: 3, borderColor: brandPalette.ivory },
  context: { alignSelf: 'center', width: '100%', maxWidth: layoutV2.maxTabletWidth, padding: spaceV2.gutter, gap: spaceV2.sm },
  contextHeading: { flexDirection: 'row', alignItems: 'center', gap: spaceV2.md },
});
