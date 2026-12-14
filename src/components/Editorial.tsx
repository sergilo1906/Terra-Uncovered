// Les files, els encapçalaments i els segells comparteixen la tinta i les mesures de l'atles.
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { type ReactNode, useContext, useState } from 'react';
import { FieldIcon, type FieldIconName } from './FieldIcon';
import { dimensions, foundation, palette, radius, space, typography } from './theme';
import { Action, EditorialPageContext } from './ui';
import { useDesignTheme } from '../design/ThemeContext';
import { Icon, SectionHeader, Type } from './v2/Primitives';
import { StateBlock } from './v2/Surfaces';

export function SectionHeading({ title, detail }: { title: string; detail?: string }) {
  const editorial = useContext(EditorialPageContext);
  if (editorial) return <View style={styles.heading}><SectionHeader title={title} />
    {!!detail && <Type tone="textSecondary">{detail}</Type>}</View>;
  return <View style={styles.heading}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
    {detail && <Text style={typography.bodyLight}>{detail}</Text>}
  </View>;
}

export function EntryRow({ title, detail, end, icon, onPress, dark = false }: {
  title: string; detail?: string; end?: string; icon?: ReactNode; onPress?: () => void; dark?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const editorial = useContext(EditorialPageContext);
  const { colors } = useDesignTheme();
  const stacked = width / fontScale < 340;
  const stamp = end && (editorial ? <Type tone="textSecondary" variant="bodySecondary" style={!stacked && styles.endColumn}>{end}</Type> : <Text style={[typography.small, styles.rowEnd, !stacked && styles.endColumn, dark && styles.onDark]}>{end}</Text>);
  const row = [styles.row, editorial ? { borderColor: colors.divider } : dark && styles.darkRow];
  const body = <>
    {icon}
    <View style={styles.rowCopy}>
      {editorial ? <Type variant="subheading">{title}</Type> : <Text style={[typography.label, dark && styles.onDark]}>{title}</Text>}
      {detail && (editorial ? <Type variant="bodySecondary" tone="textSecondary">{detail}</Type>
        : <Text style={dark ? typography.bodyLight : typography.small}>{detail}</Text>)}
      {stacked && stamp}
    </View>
    {!stacked && stamp}
    {onPress && (editorial ? <Icon name="chevron" color={colors.textSecondary} size={16} rotation={-90} />
      : <Text accessible={false} style={[styles.chevron, dark && styles.onDark]}>›</Text>)}
  </>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={[title, detail, end].filter(Boolean).join('. ')}
    onPress={onPress} style={({ pressed }) => [row, pressed && (editorial ? { backgroundColor: colors.surfacePressed } : foundation.pressed)]}>{body}</Pressable>
    : <View style={row}>{body}</View>;
}

export function Ledger({ items, dark = false }: { items: { label: string; value: string }[]; dark?: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  const [availableWidth, measure] = useState<number>();
  // La fitxa pot ser més estreta que la pantalla, sobretot quan té marges o s'obre al mapa.
  const singleColumn = (availableWidth ?? width) / fontScale < 320;
  return <View style={[styles.ledger, singleColumn && styles.ledgerStack]}
    onLayout={({ nativeEvent }) => measure(nativeEvent.layout.width)}>
    {items.map(({ label, value }) => <View key={label}
    style={[styles.ledgerLine, !singleColumn && styles.ledgerColumn, dark && styles.darkRow]}>
    <Text style={[styles.ledgerValue, dark && styles.onDark]}>{value}</Text>
    <Text style={dark ? typography.bodyLight : typography.small}>{label}</Text>
  </View>)}</View>;
}

export type StampTone = 'presence' | 'country' | 'region' | 'capital' | 'landmark';
const stampMarks: Record<StampTone, { icon: FieldIconName; ink: string }> = {
  presence: { icon: 'pin', ink: palette.muted },
  country: { icon: 'globe', ink: palette.rust },
  region: { icon: 'territory', ink: palette.moss },
  capital: { icon: 'sun', ink: palette.warning },
  landmark: { icon: 'badge', ink: palette.pending },
};

export function AtlasStamp({ tone, size = 46 }: { tone: StampTone; size?: number }) {
  const editorial = useContext(EditorialPageContext);
  const { colors } = useDesignTheme();
  const { ink: paperInk, icon } = stampMarks[tone];
  const ink = editorial ? tone === 'presence' ? colors.textSecondary : colors.accentEditorial : paperInk;
  const rounding = tone === 'country' ? size / 2 : tone === 'capital' ? radius.stamp : radius.field;
  return <View accessible={false} importantForAccessibility="no-hide-descendants"
    style={[styles.stamp, { width: size, height: size, borderColor: ink, borderRadius: rounding }]}>
    <View style={[styles.stampInner, { borderColor: ink, borderRadius: Math.max(0, rounding - 3) }]}>
      <FieldIcon name={icon} size={Math.floor(size * 0.46)} color={ink} />
    </View>
  </View>;
}

export function ReadState({ loading, failed, retry, dark = true }: { loading: string; failed?: string; retry?: { label: string; onPress: () => void }; dark?: boolean }) {
  const editorial = useContext(EditorialPageContext);
  if (editorial) return <StateBlock kind={failed ? 'error' : 'loading'} title={failed ?? loading}
    action={failed ? retry?.label : undefined} onAction={retry?.onPress} />;
  if (failed) return <View style={styles.state}>
    <Text accessibilityRole="alert" style={dark ? typography.bodyLight : typography.body}>{failed}</Text>
    {retry && <Action {...retry} secondary compact />}
  </View>;
  return <View style={styles.state} accessible accessibilityLabel={loading} accessibilityState={{ busy: true }}>
    <ActivityIndicator size="small" color={dark ? palette.gold : palette.rust} />
    <Text style={dark ? typography.bodyLight : typography.body}>{loading}</Text>
  </View>;
}

const styles = StyleSheet.create({
  heading: { gap: space.xs, marginBottom: space.xs },
  sectionTitle: { ...typography.title, color: palette.cream },
  row: { minHeight: dimensions.touch, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  darkRow: { borderColor: palette.darkBorder },
  rowCopy: { flex: 1, gap: 3 },
  onDark: { color: palette.cream },
  rowEnd: { fontVariant: ['tabular-nums'] },
  endColumn: { maxWidth: '38%' },
  chevron: { color: palette.muted, fontSize: 23, lineHeight: 25 },
  ledger: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  ledgerStack: { flexDirection: 'column', flexWrap: 'nowrap' },
  ledgerLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.border,
    gap: space.xs, paddingVertical: space.sm },
  ledgerColumn: { flexGrow: 1, flexBasis: '43%' },
  ledgerValue: { ...typography.title, fontVariant: ['tabular-nums'] },
  stamp: { padding: 3, borderWidth: 1 },
  stampInner: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  state: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, minHeight: dimensions.touch },
});
