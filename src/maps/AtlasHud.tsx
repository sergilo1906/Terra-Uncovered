// Dibuixa els controls del mapa, la brúixola, l'escala i les atribucions.
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { palette, serif } from '../components/theme';
import type { Language, translations } from '../i18n/strings';
import { formatDistance, formatNumber } from '../utils/format';
import { atlasCredits } from './atlasStyle';
import { atlasScale, maxZoom, minZoom } from './viewport';

type Copy = typeof translations.en;

export function CompassNeedle({ bearing = 0 }: { bearing?: number }) {
  return (
    <View accessible={false} style={[styles.needle, { transform: [{ rotate: `${-bearing}deg` }] }]}>
      <View style={styles.northPoint} />
      <View style={styles.southPoint} />
    </View>
  );
}

function Tool({ label, onPress, children, disabled, compass = false }: PropsWithChildren<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compass?: boolean;
}>) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, compass && styles.compass, (pressed || disabled) && styles.dim]}
    >
      {children}
    </Pressable>
  );
}

export function AtlasControls({ t, bearing, zoom, fullscreen, locating, onNorth, onZoom, onLocate, onFullscreen, onMarkers }: {
  t: Copy;
  bearing: number;
  zoom: number;
  fullscreen: boolean;
  locating: boolean;
  onNorth: () => void;
  onZoom: (step: number) => void;
  onLocate: () => void;
  onFullscreen: () => void;
  onMarkers: () => void;
}) {
  const degrees = Math.round((bearing + 360) % 360) % 360;
  return (
    <View style={styles.controls}>
      <View style={styles.group}>
        <Tool label={t.north} onPress={onNorth} compass>
          <Text style={styles.north}>N</Text>
          <CompassNeedle bearing={bearing} />
          <Text testID="atlas-bearing" style={styles.degrees}>{degrees}°</Text>
        </Tool>
      </View>
      <View style={styles.group}>
        <Tool label={t.zoomIn} onPress={() => onZoom(1)} disabled={zoom >= maxZoom - 0.01}>
          <Text style={styles.glyph}>+</Text>
        </Tool>
        <View style={styles.divider} />
        <Tool label={t.zoomOut} onPress={() => onZoom(-1)} disabled={zoom <= minZoom + 0.01}>
          <Text style={styles.glyph}>−</Text>
        </Tool>
      </View>
      <View style={styles.group}>
        <Tool label={locating ? t.locating : t.recenter} onPress={onLocate} disabled={locating}>
          {locating ? <ActivityIndicator color={palette.rust} /> : <Text style={[styles.glyph, styles.target]}>⌖</Text>}
        </Tool>
      </View>
      <View style={styles.group}>
        <Tool label={fullscreen ? t.exitFullScreen : t.fullScreen} onPress={onFullscreen}>
          <View style={styles.corners} accessible={false}>
            <View style={[styles.corner, styles.topLeft, fullscreen && styles.inwardTopLeft]} />
            <View style={[styles.corner, styles.topRight, fullscreen && styles.inwardTopRight]} />
            <View style={[styles.corner, styles.bottomLeft, fullscreen && styles.inwardBottomLeft]} />
            <View style={[styles.corner, styles.bottomRight, fullscreen && styles.inwardBottomRight]} />
          </View>
        </Tool>
      </View>
      <View style={styles.group}>
        <Tool label={t.markers} onPress={onMarkers}>
          <Text style={[styles.glyph, styles.target]}>⚑</Text>
        </Tool>
      </View>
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
        <View style={styles.scaleCenter} />
      </View>
    </View>
  );
}

export function AtlasAttribution() {
  return (
    <View style={styles.credits}>
      {atlasCredits.map(({ label, url }, index) => (
        <Text key={label} accessibilityRole="link" onPress={() => { void Linking.openURL(url); }} style={styles.credit}>
          {index === 0 ? label : `· ${label}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 9, alignItems: 'center' },
  group: {
    backgroundColor: palette.panel, borderRadius: 9, borderWidth: 1, borderColor: palette.border,
    overflow: 'hidden', boxShadow: '0 2px 6px #3D32283A',
  },
  tool: { width: 47, height: 46, alignItems: 'center', justifyContent: 'center' },
  compass: { height: 72, gap: 1 },
  dim: { opacity: 0.48 },
  north: { color: palette.rust, fontFamily: serif, fontSize: 13, fontWeight: '700' },
  degrees: { color: palette.muted, fontSize: 9, fontWeight: '600', fontVariant: ['tabular-nums'] },
  needle: { alignItems: 'center', height: 26, width: 18 },
  northPoint: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: palette.rust },
  southPoint: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: palette.ink },
  divider: { marginHorizontal: 8, height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
  glyph: { fontSize: 25, lineHeight: 29, color: palette.ink },
  target: { color: palette.rust },
  corners: { width: 17, height: 17 },
  corner: { position: 'absolute', width: 6, height: 6, borderColor: palette.ink },
  topLeft: { top: 0, left: 0, borderTopWidth: 1.6, borderLeftWidth: 1.6 },
  topRight: { top: 0, right: 0, borderTopWidth: 1.6, borderRightWidth: 1.6 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 1.6, borderLeftWidth: 1.6 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 1.6, borderRightWidth: 1.6 },
  inwardTopLeft: { transform: [{ rotate: '180deg' }] },
  inwardTopRight: { transform: [{ rotate: '180deg' }] },
  inwardBottomLeft: { transform: [{ rotate: '180deg' }] },
  inwardBottomRight: { transform: [{ rotate: '180deg' }] },
  scale: { alignItems: 'flex-start', paddingHorizontal: 6, paddingVertical: 4, backgroundColor: palette.panel, borderRadius: 4 },
  scaleText: { color: palette.ink, fontSize: 10, fontWeight: '700', fontVariant: ['tabular-nums'] },
  scaleLine: { minWidth: 14, height: 5, borderColor: palette.ink, borderBottomWidth: 1.3, borderLeftWidth: 1, borderRightWidth: 1 },
  scaleCenter: { alignSelf: 'center', marginTop: 2, height: 2, width: 1, backgroundColor: palette.ink },
  credits: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignSelf: 'flex-end', paddingHorizontal: 5, paddingVertical: 3, columnGap: 3, backgroundColor: palette.panel, borderRadius: 4 },
  credit: { color: palette.ink, fontSize: 9, lineHeight: 13 },
});
