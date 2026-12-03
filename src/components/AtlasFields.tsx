// Reutilitza els selectors, els indicadors de progrés i l'estil dels camps de l'atles.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dimensions, foundation, palette, progressPercent, radius, space, typography } from './theme';

export function AtlasChoices<T extends string>({ label, options, selected, onChange, disabled = false }: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={atlasFields.actions}>
      {options.map(({ value, label: text }) => {
        const active = selected === value;
        return (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: active, disabled }} disabled={disabled}
            onPress={() => onChange(value)} style={({ pressed }) => [styles.choice, active && styles.selected,
              pressed && foundation.pressed, disabled && foundation.disabled]}>
            <Text style={[styles.choiceLabel, active && styles.selectedLabel]}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AtlasProgress({ value, label }: { value: number; label: string }) {
  const percent = progressPercent(value);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={percent === undefined ? undefined : { min: 0, max: 100, now: percent }} style={styles.track}>
      <View style={[styles.fill, { width: `${percent ?? 0}%` }]} />
    </View>
  );
}

export const atlasFields = StyleSheet.create({
  actions: foundation.actions,
  input: {
    borderRadius: radius.field, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.background,
    color: palette.ink, minHeight: dimensions.touch, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16,
  },
});

const styles = StyleSheet.create({
  choice: {
    minHeight: dimensions.touch, paddingHorizontal: space.md, justifyContent: 'center', borderWidth: 1,
    borderColor: palette.border, borderRadius: radius.small, backgroundColor: palette.background,
  },
  selected: { backgroundColor: palette.ink, borderColor: palette.ink },
  choiceLabel: { ...typography.small, color: palette.ink, fontWeight: '700' },
  selectedLabel: { color: palette.panel },
  track: { height: 5, backgroundColor: palette.background, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, backgroundColor: palette.moss },
});
