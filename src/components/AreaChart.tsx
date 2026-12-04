// Mostra les superfícies reals per període amb columnes seleccionables i etiquetes llegibles.
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { type Language, translations } from '../i18n/strings';
import type { Period } from '../utils/calendar';
import { chartBarHeight, chartValue, type ChartBin } from '../utils/chartPeriods';
import { formatArea, type Units } from '../utils/format';
import { dimensions, foundation, palette, radius, space, typography } from './theme';

export function AreaChart({ bins, areas, lang, period, units = 'metric' }: {
  bins: ChartBin[]; areas: number[]; lang: Language; period: Period; units?: Units;
}) {
  const [selection, setSelection] = useState<string>();
  const [width, setWidth] = useState(0);
  const plot = useRef<ComponentRef<typeof ScrollView>>(null);
  const { fontScale } = useWindowDimensions();
  const values = bins.map((_, index) => chartValue(areas[index]));
  const maximum = values.reduce<number>((largest, area) => Math.max(largest, area ?? 0), 0);
  const index = bins.findIndex(({ from }) => from === selection);
  const selected = index < 0 ? bins.length - 1 : index;
  const short = new Intl.DateTimeFormat(lang, period === 'year' ? { month: 'short' } : { day: 'numeric' });
  const long = new Intl.DateTimeFormat(lang, period === 'year' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  const column = Math.max(dimensions.touch, 35 * fontScale, width / Math.max(1, bins.length));
  const rangeLabel = (bin: ChartBin) => period === 'month'
    ? `${long.format(bin.start)} – ${long.format(bin.end.getTime() - 1)}` : long.format(bin.start);
  const current = bins[selected];
  const areaLabel = (index: number) => {
    const value = values[index];
    return value === undefined ? translations[lang].unavailableValue : formatArea(value, lang, units);
  };
  return (
    <View style={styles.chart} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {current && <View style={styles.selection} accessibilityLiveRegion="polite">
        <Text style={typography.body}>{rangeLabel(current)}</Text>
        <Text style={styles.area}>{areaLabel(selected)}</Text>
      </View>}
      {maximum > 0 && <Text style={styles.axis}>{formatArea(maximum, lang, units)}</Text>}
      <ScrollView ref={plot} horizontal showsHorizontalScrollIndicator={column * bins.length > width + 1}
        onContentSizeChange={() => {
          // Si hi ha desplaçament horitzontal, l'últim període seleccionat d'entrada ha de quedar visible.
          if (selection === undefined) plot.current?.scrollToEnd({ animated: false });
        }}>
        {bins.map((bin, index) => {
          const active = selected === index;
          const area = values[index];
          return <Pressable key={bin.from} accessibilityRole="button" accessibilityState={{ selected: active }}
            accessibilityLabel={`${rangeLabel(bin)} · ${areaLabel(index)}`} onPress={() => setSelection(bin.from)}
            style={({ pressed }) => [styles.column, { width: column }, pressed && foundation.pressed]}>
            <View style={styles.plot}>
              {area !== undefined && <View style={[styles.bar, active && styles.barActive, { height: chartBarHeight(area, maximum) }]} />}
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
  area: { ...typography.label, fontVariant: ['tabular-nums'] },
  axis: { ...typography.small, fontVariant: ['tabular-nums'], alignSelf: 'flex-end' },
  column: { alignItems: 'center' },
  plot: { height: 84, width: '100%', alignItems: 'center', justifyContent: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  bar: { backgroundColor: palette.chartBar, width: '51%', maxWidth: 34, borderTopLeftRadius: radius.small, borderTopRightRadius: radius.small },
  barActive: { backgroundColor: palette.rust },
  tick: { ...typography.small, textAlign: 'center', minHeight: 28, paddingVertical: space.xs },
  tickActive: { color: palette.rust, fontWeight: '700', textDecorationLine: 'underline' },
});
