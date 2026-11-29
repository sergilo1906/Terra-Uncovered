// Dibuixa una miniatura del recorregut real mantenint els trams de GPS separats.
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RoutePoint } from '../types/exploration';
import { wrapLongitude } from '../utils/geo';
import { FieldIcon } from './FieldIcon';
import { palette, radius, space, typography } from './theme';

const previewHeight = 92;

function sketch(points: RoutePoint[], width: number) {
  let longitude = points[0].longitude;
  const latitude = points[0].latitude;
  const cosine = Math.cos(latitude * Math.PI / 180);
  const path = points.map((point, i) => {
    if (i) longitude += wrapLongitude(point.longitude - points[i - 1].longitude);
    return { x: (longitude - points[0].longitude) * cosine, y: latitude - point.latitude, segment: point.segment };
  });
  const xs = path.map(({ x }) => x);
  const ys = path.map(({ y }) => y);
  const lowX = Math.min(...xs), highX = Math.max(...xs), lowY = Math.min(...ys), highY = Math.max(...ys);
  const factor = Math.min((width - 28) / Math.max(highX - lowX, 0.000035), (previewHeight - 28) / Math.max(highY - lowY, 0.000035));
  return path.map(({ x, y, segment }) => ({ segment, x: width / 2 + (x - (highX + lowX) / 2) * factor,
    y: previewHeight / 2 + (y - (highY + lowY) / 2) * factor }));
}

export function RoutePreview({ points, label, singleLabel }: { points: RoutePoint[]; label: string; singleLabel: string }) {
  const [width, setWidth] = useState(0);
  const path = useMemo(() => width > 28 && points.length ? sketch(points, width) : [], [points, width]);
  if (points.length === 1) return <View style={styles.single}>
    <FieldIcon name="gps" size={17} color={palette.rust} /><Text style={typography.small}>{singleLabel}</Text>
  </View>;
  return (
    <View accessibilityRole="image" accessible accessibilityLabel={label} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={styles.preview}>
      <View style={styles.inset} />
      {path.map((point, index) => {
        const before = path[index - 1];
        if (!before || before.segment !== point.segment) return <View key={index} style={[styles.point, { left: point.x - 3, top: point.y - 3 }]} />;
        const dx = point.x - before.x;
        const dy = point.y - before.y;
        const length = Math.hypot(dx, dy);
        return <View key={index} style={[styles.line, { width: length, left: (before.x + point.x - length) / 2,
          top: (before.y + point.y) / 2 - 1, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { height: previewHeight, backgroundColor: palette.background, borderRadius: radius.small, overflow: 'hidden' },
  single: { backgroundColor: palette.background, padding: space.sm, borderRadius: radius.small,
    flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  inset: { position: 'absolute', top: space.xs, bottom: space.xs, left: space.xs, right: space.xs,
    borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.small },
  point: { position: 'absolute', width: 6, height: 6, backgroundColor: palette.rust, borderRadius: 3 },
  line: { position: 'absolute', height: 2, backgroundColor: palette.rust, borderRadius: 1 },
});
