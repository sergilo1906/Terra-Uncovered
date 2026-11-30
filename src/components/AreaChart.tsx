// Mostra les superfícies reals per període amb columnes seleccionables i etiquetes llegibles.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Language } from '../i18n/strings';
import type { Period } from '../utils/calendar';
import type { ChartBin } from '../utils/chartPeriods';
import { formatArea, type Units } from '../utils/format';
import { dimensions, foundation, palette, radius, space, typography } from './theme';

export function AreaChart({ bins, areas, lang, period, units = 'metric' }: {
  bins: ChartBin[]; areas: number[]; lang: Language; period: Period; units?: Units;
}) {
  const [selection, setSelection] = useState<number>();
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const maximum = Math.max(0, ...areas);
  const selected = selection ?? bins.length - 1;
  const short = new Intl.DateTimeFormat(lang, period === 'year' ? { month: 'short' } : { day: 'numeric' });
  const long = new Intl.DateTimeFormat(lang, period === 'year' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  const column = Math.max(dimensions.touch, 35 * fontScale, width / bins.length);
  const rangeLabel = (bin: ChartBin) => period === 'month'
    ? `${long.format(bin.start)} – ${long.format(bin.end.getTime() - 1)}` : long.format(bin.start);
  const current = bins[selected];
  return (
    <View style={styles.chart} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {current && <View style={styles.selection} accessibilityLiveRegion="polite">
        <Text style={typography.body}>{rangeLabel(current)}</Text>
        <Text style={typography.label}>{formatArea(areas[selected], lang, units)}</Text>
      </View>}
      {maximum > 0 && <Text style={styles.axis}>{formatArea(maximum, lang, units)}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={column * bins.length > width + 1}>
        {bins.map((bin, index) => {
          const active = selected === index;
          const area = areas[index];
          return <Pressable key={bin.from} accessibilityRole="button" accessibilityState={{ selected: active }}
            accessibilityLabel={`${rangeLabel(bin)} · ${formatArea(area, lang, units)}`} onPress={() => setSelection(index)}
            style={({ pressed }) => [styles.column, { width: column }, pressed && foundation.pressed]}>
            <View style={styles.plot}>
              <View style={[styles.bar, active && styles.barActive, { height: maximum ? Math.max(2, 80 * area / maximum) : 2 }]} />
            </View>
            <Text style={[styles.tick, active && styles.tickActive]}>{short.format(bin.start)}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
  selection: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'baseline', gap: space.sm },
  axis: { ...typography.small, alignSelf: 'flex-end' },
  column: { alignItems: 'center' },
  plot: { height: 84, width: '100%', alignItems: 'center', justifyContent: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  bar: { backgroundColor: '#96744B', width: '51%', maxWidth: 34, borderTopLeftRadius: radius.small, borderTopRightRadius: radius.small },
  barActive: { backgroundColor: palette.rust },
  tick: { ...typography.small, textAlign: 'center', minHeight: 28, paddingVertical: space.xs },
  tickActive: { color: palette.rust, fontWeight: '700' },
});
