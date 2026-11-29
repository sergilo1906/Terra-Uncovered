// Dibuixa els controls del mapa, la brúixola, l'escala i les atribucions.
import { type PropsWithChildren, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FieldIcon } from '../components/FieldIcon';
import { dimensions, foundation, palette, radius, serif, shadow, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import type { Language, translations } from '../i18n/strings';
import { useExploration } from '../services/ExplorationProvider';
import { formatDistance, formatNumber } from '../utils/format';
import { atlas, atlasCompass, atlasTarget } from './atlasPalette';
import { atlasCredits } from './atlasStyle';
import { atlasScale, maxZoom, minZoom } from './viewport';

type Copy = typeof translations.en;

function CompassNeedle({ bearing }: { bearing: number }) {
  return (
    <View accessible={false} style={[styles.rose, { transform: [{ rotate: `${-bearing}deg` }] }]}>
      <Image accessible={false} source={atlasCompass} style={styles.needle} />
      <View style={styles.needleNorth} />
    </View>
  );
}

function Tool({ label, onPress, children, disabled, compass = false, compact = false, value }: PropsWithChildren<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compass?: boolean;
  compact?: boolean;
  value?: string;
}>) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityValue={value ? { text: value } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, compass && styles.compass, compact && styles.compactTool, (pressed || disabled) && styles.dim]}
    >
      {children}
    </Pressable>
  );
}

export function AtlasControls({ t, bearing, zoom, fullscreen, locating, compact, onNorth, onZoom, onLocate, onFullscreen, onMarkers }: {
  t: Copy;
  bearing: number;
  zoom: number;
  fullscreen: boolean;
  locating: boolean;
  compact: boolean;
  onNorth: () => void;
  onZoom: (step: number) => void;
  onLocate?: () => void;
  onFullscreen: () => void;
  onMarkers?: () => void;
}) {
  const degrees = Math.round((bearing + 360) % 360) % 360;
  const group = [styles.group, compact && styles.compactGroup];
  const fullscreenControl = (
    <Tool label={fullscreen ? t.exitFullScreen : t.fullScreen} onPress={onFullscreen} compact={compact}>
      <View style={styles.corners} accessible={false}>
        <View style={[styles.corner, styles.topLeft, fullscreen && styles.inwardTopLeft]} />
        <View style={[styles.corner, styles.topRight, fullscreen && styles.inwardTopRight]} />
        <View style={[styles.corner, styles.bottomLeft, fullscreen && styles.inwardBottomLeft]} />
        <View style={[styles.corner, styles.bottomRight, fullscreen && styles.inwardBottomRight]} />
      </View>
    </Tool>
  );
  if (fullscreen) return <View style={styles.group}>{fullscreenControl}</View>;
  return (
    <View style={[styles.controls, compact && styles.compactControls]}>
      <View style={group}>
        <Tool label={t.north} onPress={onNorth} compass compact={compact} value={`${degrees}°`}>
          {!compact && <Text style={styles.north}>N</Text>}
          <CompassNeedle bearing={bearing} />
          <Text testID="atlas-bearing" maxFontSizeMultiplier={compact ? 1.5 : undefined} style={styles.degrees}>{degrees}°</Text>
        </Tool>
      </View>
      <View style={group}>
        <Tool label={t.zoomIn} onPress={() => onZoom(1)} disabled={zoom >= maxZoom - 0.01} compact={compact}>
          <Text allowFontScaling={!compact} style={styles.glyph}>+</Text>
        </Tool>
        <View style={[styles.divider, compact && styles.compactDivider]} />
        <Tool label={t.zoomOut} onPress={() => onZoom(-1)} disabled={zoom <= minZoom + 0.01} compact={compact}>
          <Text allowFontScaling={!compact} style={styles.glyph}>−</Text>
        </Tool>
      </View>
      {onLocate && <View style={group}>
        <Tool label={locating ? t.locating : t.recenter} onPress={onLocate} disabled={locating} compact={compact}>
          {locating ? <ActivityIndicator color={palette.gold} /> : <Image accessible={false} source={atlasTarget} style={styles.toolIcon} />}
        </Tool>
      </View>}
      <View style={group}>{fullscreenControl}</View>
      {onMarkers && <View style={group}>
        <Tool label={t.markers} onPress={onMarkers} compact={compact}>
          <FieldIcon name="pin" size={22} color={palette.gold} />
        </Tool>
      </View>}
    </View>
  );
}

export function AtlasScale({ latitude, zoom, lang, label }: { latitude: number; zoom: number; lang: Language; label: string }) {
  const { meters, width } = atlasScale(latitude, zoom);
  const value = meters < 1 ? `${formatNumber(meters, lang, 2)} m` : formatDistance(meters, lang);
  return (
    <View accessible accessibilityLabel={`${label} · ${value}`} style={styles.scale}>
      <Text testID="atlas-scale" style={styles.scaleText}>{value}</Text>
      <View style={[styles.scaleLine, { width }]}>
        <View style={styles.scaleDark} />
        <View style={styles.scaleLight} />
      </View>
    </View>
  );
}

export function AtlasAttribution() {
  const { t } = useExploration();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t.mapLicenses} onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.credits, pressed && foundation.pressed]}>
        <Text maxFontSizeMultiplier={1.2} style={styles.credit}>{atlasCredits.map(({ label }) => label).join(' · ')}</Text>
      </Pressable>
      {open && <Modal visible transparent animationType={reduced ? 'none' : 'fade'}
        supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.creditModal}>
          <ScrollView contentContainerStyle={[foundation.column, styles.creditModalBody]}>
            <Panel>
              <Text accessibilityRole="header" style={typography.title}>{t.mapLicenses}</Text>
              {atlasCredits.map(({ label, url }) => <Pressable key={label} accessibilityRole="link"
                onPress={() => { void Linking.openURL(url); }} style={({ pressed }) => [styles.creditLink, pressed && foundation.pressed]}>
                <Text style={typography.label}>{label}</Text>
              </Pressable>)}
              <Action label={t.close} secondary onPress={() => setOpen(false)} />
            </Panel>
          </ScrollView>
        </SafeAreaView>
      </Modal>}
    </>
  );
}

const styles = StyleSheet.create({
  controls: { gap: space.sm, alignItems: 'center' },
  // Els controls compactes es mantenen junts i poden saltar de línia si l'àrea segura és estreta.
  compactControls: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 0,
    alignSelf: 'flex-end', width: '100%', maxWidth: 299,
    backgroundColor: palette.coal, borderRadius: radius.field, borderWidth: 1, borderColor: palette.darkBorder,
  },
  group: {
    backgroundColor: palette.coal, borderRadius: radius.field, borderWidth: 1, borderColor: palette.darkBorder,
    overflow: 'hidden', boxShadow: shadow.float,
  },
  compactGroup: { flexDirection: 'row', borderWidth: 0, backgroundColor: 'transparent', boxShadow: 'none' },
  tool: { width: dimensions.touch, height: dimensions.touch, alignItems: 'center', justifyContent: 'center' },
  toolIcon: { width: 22, height: 22, tintColor: palette.gold },
  compactTool: { width: dimensions.touch, height: dimensions.touch },
  compass: { height: 64, gap: 1 },
  dim: { opacity: 0.48 },
  north: { color: palette.gold, fontFamily: serif, fontSize: 13, fontWeight: '700' },
  degrees: { color: palette.onDarkMuted, fontSize: 10, fontWeight: '600', fontVariant: ['tabular-nums'] },
  needle: { height: 25, width: 25, tintColor: palette.gold },
  rose: { width: 25, height: 25 },
  needleNorth: { position: 'absolute', top: 4, left: 10, borderBottomWidth: 7, borderBottomColor: '#C77B60',
    borderLeftWidth: 2.5, borderRightWidth: 2.5, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  divider: { marginHorizontal: space.sm, height: StyleSheet.hairlineWidth, backgroundColor: palette.darkBorder },
  compactDivider: { marginHorizontal: 0, width: StyleSheet.hairlineWidth, height: 28, alignSelf: 'center' },
  glyph: { fontSize: 25, lineHeight: 29, color: palette.cream },
  corners: { width: 17, height: 17 },
  corner: { position: 'absolute', width: 6, height: 6, borderColor: palette.cream },
  topLeft: { top: 0, left: 0, borderTopWidth: 1.6, borderLeftWidth: 1.6 },
  topRight: { top: 0, right: 0, borderTopWidth: 1.6, borderRightWidth: 1.6 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 1.6, borderLeftWidth: 1.6 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 1.6, borderRightWidth: 1.6 },
  inwardTopLeft: { transform: [{ rotate: '180deg' }] },
  inwardTopRight: { transform: [{ rotate: '180deg' }] },
  inwardBottomLeft: { transform: [{ rotate: '180deg' }] },
  inwardBottomRight: { transform: [{ rotate: '180deg' }] },
  scale: { alignItems: 'flex-start', paddingHorizontal: 7, paddingVertical: 5, backgroundColor: atlas.light, borderRadius: 3 },
  scaleText: { color: atlas.ink, fontFamily: serif, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  scaleLine: { minWidth: 14, height: 4, flexDirection: 'row', borderColor: atlas.ink, borderWidth: StyleSheet.hairlineWidth },
  scaleDark: { flex: 1, backgroundColor: atlas.ink },
  scaleLight: { flex: 1, backgroundColor: atlas.light },
  credits: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44 },
  credit: { color: palette.ink, fontSize: 10, lineHeight: 13, textAlign: 'right', backgroundColor: palette.panel,
    borderRadius: radius.small, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 3 },
  creditModal: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#22191388' },
  creditModalBody: { padding: space.lg, flexGrow: 1, justifyContent: 'flex-end' },
  creditLink: { minHeight: dimensions.touch, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
});
