// Reutilitza els selectors, els indicadors de progrés i l'estil dels camps de l'atles.
import { type ComponentProps, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAtlasSession } from '../services/ExplorationProvider';
import { FieldIcon } from './FieldIcon';
import { dimensions, foundation, palette, progressPercent, radius, space, typography } from './theme';

export function AtlasChoices<T extends string>({ label, options, selected, onChange, disabled = false }: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View accessible={false} accessibilityRole="radiogroup" accessibilityLabel={label} style={atlasFields.actions}>
      {options.map(({ value, label: text }) => {
        const active = selected === value;
        return (
          <Pressable key={value} accessibilityRole="radio" accessibilityLabel={text}
            accessibilityState={{ checked: active, disabled }} disabled={disabled}
            onPress={() => onChange(value)} style={({ pressed }) => [styles.choice, active && styles.selected,
              pressed && !active && styles.pressed, disabled && styles.disabled]}>
            {active && <FieldIcon name="check" color={disabled ? palette.disabledInk : palette.panel} size={14} />}
            <Text style={[styles.choiceLabel, active && styles.selectedLabel, disabled && styles.disabledLabel]}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AtlasInput({ label, ref, style, onFocus, onBlur, editable = true, ...props }:
  ComponentProps<typeof TextInput> & { label?: string }) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    {label && <Text style={typography.label}>{label}</Text>}
    <TextInput ref={ref} {...props} editable={editable} accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ ...props.accessibilityState, disabled: !editable }}
      placeholderTextColor={props.placeholderTextColor ?? palette.muted}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[atlasFields.input, style, focused && styles.fieldFocus, !editable && styles.disabled]} />
  </View>;
}

export function AtlasProgress({ value, label, loading = false }: { value?: number; label: string; loading?: boolean }) {
  const { t } = useAtlasSession();
  const percent = loading || value === undefined ? undefined : progressPercent(value);
  if (percent === undefined) {
    const text = loading ? t.loadingRecords : t.unavailableValue;
    return <View accessible accessibilityLabel={`${label} · ${text}`} accessibilityState={{ busy: loading }} style={styles.unknown}>
      {loading && <ActivityIndicator accessible={false} color={palette.rust} size="small" />}
      <Text style={typography.small}>{text}</Text>
    </View>;
  }
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.track}>
      <View style={[styles.fill, { width: `${percent}%` }]} />
    </View>
  );
}

export const atlasFields = StyleSheet.create({
  actions: foundation.actions,
  input: {
    borderRadius: radius.field, borderWidth: 1, borderColor: palette.controlBorder, backgroundColor: palette.background,
    color: palette.ink, minHeight: dimensions.touch, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16,
  },
});

const styles = StyleSheet.create({
  choice: {
    minHeight: dimensions.touch, maxWidth: '100%', paddingHorizontal: space.md, paddingVertical: space.sm,
    flexDirection: 'row', alignItems: 'center', gap: space.xs, borderWidth: 1,
    borderColor: palette.controlBorder, borderRadius: radius.small, backgroundColor: palette.background,
  },
  selected: { backgroundColor: palette.ink, borderColor: palette.ink },
  pressed: { backgroundColor: palette.pressedPaper },
  disabled: { backgroundColor: palette.disabledPaper, borderColor: palette.border },
  choiceLabel: { ...typography.small, color: palette.ink, fontWeight: '700', flexShrink: 1 },
  selectedLabel: { color: palette.panel },
  disabledLabel: { color: palette.disabledInk },
  field: { gap: space.xs },
  fieldFocus: { borderColor: palette.focus, boxShadow: `0 0 0 1px ${palette.focus}` },
  unknown: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  track: { height: 7, backgroundColor: palette.background, borderRadius: radius.small, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: palette.moss },
});
