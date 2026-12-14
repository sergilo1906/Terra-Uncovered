// Controls tàctils i tipografia compartida del sistema 2.0.
import { useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Switch, Text, TextInput, View,
  type ImageSourcePropType, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useDesignTheme } from '../../design/ThemeContext';
import { progressPercent } from '../../design/accessibility';
import { iconCatalogV2, type IconNameV2, iconSizesV2 } from '../../design/icons';
import { elevationV2, layoutV2, motionV2, radiusV2, spaceV2, strokeV2, typographyV2, type TypographyScale } from '../../design/tokens';
import { FieldIcon } from '../FieldIcon';

export function Type({ children, variant = 'body', tone = 'textPrimary', style, header = false }: PropsWithChildren<{
  variant?: keyof TypographyScale; tone?: 'textPrimary' | 'textSecondary' | 'textMuted' | 'accentEditorial';
  style?: StyleProp<TextStyle>; header?: boolean;
}>) {
  const { colors, previewScale } = useDesignTheme();
  const type = typographyV2[variant];
  return <Text accessibilityRole={header ? 'header' : undefined} style={[type, {
    color: colors[tone], fontSize: (type.fontSize ?? 15) * previewScale, lineHeight: (type.lineHeight ?? 22) * previewScale,
  }, style]}>{children}</Text>;
}

export function Icon({ name, color, size = iconSizesV2.md, rotation }: { name: IconNameV2; color?: string; size?: number; rotation?: number }) {
  const { colors } = useDesignTheme();
  const spec = iconCatalogV2[name];
  return typeof spec.asset === 'string'
    ? <FieldIcon name={spec.asset} color={color ?? colors.textPrimary} size={size} rotation={rotation} />
    : <Image accessible={false} source={spec.asset as ImageSourcePropType}
      style={{ width: size, height: size, tintColor: color ?? colors.textPrimary, transform: rotation === undefined ? undefined : [{ rotate: `${rotation}deg` }] }} />;
}

type ButtonProps = { label: string; accessibilityLabel?: string; compact?: boolean; expanded?: boolean; onPress: () => void; icon?: IconNameV2; pending?: boolean; disabled?: boolean;
  selected?: boolean; variant?: 'primary' | 'secondary' | 'quiet'; accessibilityRole?: 'button' | 'tab'; style?: StyleProp<ViewStyle> };

export function Button({ label, accessibilityLabel, compact = false, expanded, onPress, icon, pending = false, disabled = false, selected, variant = 'primary', accessibilityRole = 'button', style }: ButtonProps) {
  const { colors, reducedMotion } = useDesignTheme();
  const blocked = pending || disabled;
  const spinning = pending && !reducedMotion;
  const primary = variant === 'primary';
  const quiet = variant === 'quiet';
  const ink = disabled ? colors.textDisabled : selected ? colors.selectionText
    : primary ? colors.actionPrimaryText : colors.actionSecondaryText;
  return <Pressable accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: blocked, busy: pending, selected, expanded }}
    onPress={onPress} disabled={blocked}
    style={({ pressed }) => [styles.button, compact && styles.buttonCompact, { opacity: (pressed && selected) || (pending && reducedMotion) ? motionV2.opacity.pressed : undefined,
      backgroundColor: disabled ? colors.disabledBg : selected ? colors.selection
      : primary ? pressed ? colors.actionPrimaryPressed : colors.actionPrimary
        : quiet && !pressed ? 'transparent' : pressed ? colors.actionSecondaryPressed : colors.actionSecondary }, style]}>
    {icon && <View style={[styles.buttonIcon, spinning && styles.hidden]}><Icon name={icon} color={ink} /></View>}
    <Type variant="subheading" style={[styles.buttonText, { color: ink }, spinning && styles.hidden]}>{label}</Type>
    {spinning && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.busy]}>
      <ActivityIndicator accessible={false} size="small" color={ink} />
    </View>}
  </Pressable>;
}

export function IconButton({ icon, label, onPress, selected = false, disabled = false, floating = false }: {
  icon: IconNameV2; label: string; onPress: () => void; selected?: boolean; disabled?: boolean; floating?: boolean;
}) {
  const { colors } = useDesignTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: disabled ? colors.disabledBg : selected ? colors.selection : pressed ? colors.surfacePressed : colors.surfaceElevated,
      borderColor: selected && !disabled ? colors.selection : colors.controlBorder,
      boxShadow: floating && !disabled ? elevationV2.float : undefined }]}>
    <Icon name={icon} color={disabled ? colors.textDisabled : selected ? colors.selectionText : colors.textPrimary} />
  </Pressable>;
}

export function Card({ children, editorial = false, style }: PropsWithChildren<{ editorial?: boolean; style?: StyleProp<ViewStyle> }>) {
  const { colors } = useDesignTheme();
  return <View style={[styles.card, { backgroundColor: editorial ? colors.surfaceEditorial : colors.surfaceElevated }, style]}>{children}</View>;
}

export function Divider() {
  const { colors } = useDesignTheme();
  return <View style={{ backgroundColor: colors.divider, height: strokeV2.hairline }} />;
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return <View style={styles.sectionHeader}>
    <Type variant="titleSecondary" header style={styles.flex}>{title}</Type>{action}
  </View>;
}

export function ListItem({ title, detail, icon, onPress, selected = false }: {
  title: string; detail?: string; icon: IconNameV2; onPress: () => void; selected?: boolean;
}) {
  const { colors } = useDesignTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed || selected ? colors.surfacePressed : 'transparent' }]}>
    <Icon name={icon} color={colors.interactive} />
    <View style={styles.flex}><Type variant="subheading">{title}</Type>{detail && <Type tone="textSecondary">{detail}</Type>}</View>
    <Icon name="chevron" size={16} rotation={-90} color={colors.textSecondary} />
  </Pressable>;
}

export type Tone = 'info' | 'success' | 'warning' | 'error';
export function Badge({ label, tone = 'info', icon }: { label: string; tone?: Tone; icon?: IconNameV2 }) {
  const { colors } = useDesignTheme();
  return <View style={[styles.badge, { backgroundColor: colors[`${tone}Bg`] }]}>
    {icon && <Icon name={icon} size={16} color={colors[tone]} />}
    <Type variant="label" style={{ flexShrink: 1, color: colors[tone] }}>{label}</Type>
  </View>;
}

export function Progress({ label, value, ring = false, percentage = true }: {
  label: string; value: number; ring?: boolean; percentage?: boolean;
}) {
  const { colors } = useDesignTheme();
  const percent = progressPercent(value);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={percent === undefined ? undefined : { min: 0, max: 100, now: percent }}>
    {ring ? <View style={{ alignSelf: 'flex-start', alignItems: 'center', gap: 4 }}>
      <View style={styles.ring}>
        {Array.from({ length: 32 }, (_, index) => {
          const angle = index * Math.PI / 16;
          return <View key={index} style={{ position: 'absolute', width: 4, height: 7, borderRadius: 2,
            left: 32 + Math.sin(angle) * 29, top: 30 + -Math.cos(angle) * 29, transform: [{ rotate: `${angle}rad` }],
            backgroundColor: index < Math.round((percent ?? 0) * 32 / 100) ? colors.interactive : colors.progressTrack }} />;
        })}
      </View>
      {percentage && percent !== undefined && <Type variant="label">{percent}%</Type>}
    </View> : <>
      {percentage && percent !== undefined && <Type variant="label">{percent}%</Type>}
      <View style={[styles.progress, { backgroundColor: colors.progressTrack }]}>
        <View style={[styles.progressFill, { width: `${percent ?? 0}%`, backgroundColor: colors.interactive }]} />
      </View>
    </>}
  </View>;
}

export function Toggle({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  const { colors } = useDesignTheme();
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }}
    disabled={disabled} onPress={() => onChange(!value)}
    style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfacePressed }]}>
    <Type style={[styles.flex, disabled && { color: colors.textDisabled }]}>{label}</Type>
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Switch trackColor={{ true: colors.interactive, false: colors.controlBorder }}
        thumbColor={disabled ? colors.textDisabled : value ? colors.selectionText : colors.textPrimary}
        value={value} disabled={disabled} />
    </View>
  </Pressable>;
}

export function Checkbox({ label, value, onChange, disabled, radio }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; radio?: boolean;
}) {
  const { colors } = useDesignTheme();
  const ink = disabled ? colors.textDisabled : colors.interactive;
  return <Pressable accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={{ checked: value, disabled }}
    onPress={() => onChange(!value)} disabled={disabled}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfacePressed : 'transparent' }]}>
    <View style={[styles.checkbox, { borderColor: ink, borderRadius: radio ? radiusV2.pill : radiusV2.xs, backgroundColor: value ? ink : 'transparent' }]}>
      {value && <Icon name="check" size={14} color={colors.bgPrimary} />}
    </View>
    <Type style={[styles.flex, disabled && { color: colors.textDisabled }]}>{label}</Type>
  </Pressable>;
}

export function Choices<T extends string>({ label, value, options, onChange, radio = false, tabs = false }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void; radio?: boolean; tabs?: boolean;
}) {
  return <View accessibilityRole={radio ? 'radiogroup' : tabs ? 'tablist' : undefined} accessibilityLabel={label} style={radio ? undefined : styles.choices}>
    {options.map((option) => radio ? <Checkbox key={option.value} label={option.label} radio value={value === option.value}
      onChange={() => onChange(option.value)} /> : <Button key={option.value} label={option.label} variant="secondary" accessibilityRole={tabs ? 'tab' : 'button'}
      selected={value === option.value} onPress={() => onChange(option.value)} />)}
  </View>;
}

export function Field({ label, error, search, ...input }: TextInputProps & { label: string; error?: string; search?: boolean; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const { colors, previewScale } = useDesignTheme();
  const [focused, setFocused] = useState(false);
  const disabled = input.editable === false;
  const { body } = typographyV2;
  return <View style={{ gap: spaceV2.xs }}>
    <Type variant="subheading">{label}</Type>
    <View style={[styles.input, { borderColor: error ? colors.error : focused ? colors.textPrimary : colors.controlBorder,
      backgroundColor: disabled ? colors.disabledBg : colors.surfaceElevated }]}>
      {search && <Icon name="search" color={colors.interactive} />}
      <TextInput {...input} accessibilityLabel={label} accessibilityState={{ ...input.accessibilityState, disabled }}
        onFocus={(event) => { setFocused(true); input.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); input.onBlur?.(event); }}
        placeholderTextColor={disabled ? colors.textDisabled : colors.textMuted} style={[body, styles.editable,
          { color: disabled ? colors.textDisabled : colors.textPrimary,
            fontSize: (body.fontSize ?? 15) * previewScale, lineHeight: (body.lineHeight ?? 22) * previewScale }, input.style]} />
    </View>
    {error && <View accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Type variant="bodySecondary" style={{ color: colors.error }}>{error}</Type>
    </View>}
  </View>;
}

export function Metric({ label, value, prominent = false }: { label: string; value: string; prominent?: boolean }) {
  return <View style={styles.metric} accessible accessibilityLabel={label + ': ' + value}>
    <Type variant="bodySecondary" tone="textSecondary">{label}</Type>
    <Type variant={prominent ? 'numeric' : 'titleSecondary'}>{value}</Type>
  </View>;
}

const styles = StyleSheet.create({
  buttonCompact: { paddingHorizontal: spaceV2.sm },
  flex: { flex: 1, minWidth: 0 },
  button: { minHeight: layoutV2.touchMin, minWidth: layoutV2.touchMin, maxWidth: '100%', borderRadius: radiusV2.pill,
    paddingHorizontal: spaceV2.md, paddingVertical: spaceV2.sm, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: layoutV2.iconTextGap },
  buttonIcon: { width: iconSizesV2.md, alignItems: 'center' },
  buttonText: { flexShrink: 1, textAlign: 'center' },
  hidden: { opacity: 0 },
  busy: { alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: layoutV2.touchMin, height: layoutV2.touchMin, borderRadius: radiusV2.md, borderWidth: strokeV2.thin, alignItems: 'center', justifyContent: 'center' },
  card: { padding: spaceV2.lg, borderRadius: radiusV2.md, gap: spaceV2.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: layoutV2.touchMin, gap: spaceV2.md, paddingVertical: spaceV2.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spaceV2.sm },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: spaceV2.xs,
    borderRadius: radiusV2.sm, paddingHorizontal: spaceV2.sm, paddingVertical: spaceV2.xs },
  progress: { height: 8, borderRadius: radiusV2.pill, overflow: 'hidden', marginTop: spaceV2.xs },
  progressFill: { height: '100%', borderRadius: radiusV2.pill },
  ring: { width: 68, height: 68 },
  checkbox: { width: 22, height: 22, borderWidth: strokeV2.medium, alignItems: 'center', justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spaceV2.xs, alignItems: 'center' },
  input: { flexDirection: 'row', alignItems: 'center', gap: spaceV2.sm, paddingHorizontal: spaceV2.md, borderWidth: strokeV2.thin, borderRadius: radiusV2.sm },
  editable: { minHeight: layoutV2.touchMin, flex: 1, minWidth: 0, paddingVertical: spaceV2.sm },
  metric: { minWidth: 0, gap: spaceV2.xxs },
});
