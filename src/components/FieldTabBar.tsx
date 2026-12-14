// Dibuixem la barra mentre Expo Router conserva l'historial i l'estat de les pantalles.
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useDesignTheme } from '../design/ThemeContext';
import type { IconNameV2 } from '../design/icons';
import { iconSizesV2, layoutV2, radiusV2, spaceV2, strokeV2 } from '../design/tokens';
import type { experience } from '../i18n/experience';
import { Icon, Type } from './v2/Primitives';

export const fieldTabs = [
  { route: 'explore', title: 'map', icon: 'map' },
  { route: 'discover', title: 'discover', icon: 'compass' },
  { route: 'memories', title: 'memories', icon: 'memories' },
  { route: 'passport', title: 'passport', icon: 'passport' },
  { route: 'profile', title: 'profile', icon: 'profile' },
] as const satisfies readonly { route: string; title: keyof typeof experience['en']; icon: IconNameV2 }[];

export function fieldTabRows(width: number, fontScale: number) {
  // A 320 dp amb text estàndard hi caben cinc noms. Amb lletra gran els repartim en dues files.
  return width / Math.max(1, fontScale) < 310 ? [fieldTabs.slice(0, 3), fieldTabs.slice(3)] : [fieldTabs];
}

export function FieldTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  const [keyboard, setKeyboard] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const focused = state.routes[state.index].key;
  if (keyboard || StyleSheet.flatten(descriptors[focused].options.tabBarStyle)?.display === 'none') return null;
  const rows = fieldTabRows(width - insets.left - insets.right, fontScale);
  return <View accessibilityRole="tablist" style={[styles.bar, { paddingLeft: insets.left, paddingRight: insets.right,
    paddingBottom: insets.bottom, backgroundColor: colors.tabBarBg, borderColor: colors.tabBarBorder }]}>
    {rows.map((row) => <View key={row[0].route} style={styles.row}>
      {row.map((destination, index) => {
        const route = state.routes.find(({ name }) => name === destination.route);
        if (!route) return null;
        const selected = route.key === focused;
        const title = descriptors[route.key].options.title ?? route.name;
        const color = selected ? colors.selectionText : colors.textSecondary;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected }}
          onPress={() => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          }}
          onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => [styles.item, rows.length > 1 && row.length === 3 && { flex: [0.85, 1, 1.15][index] },
            pressed && { backgroundColor: colors.surfacePressed }]}>
          <View style={[styles.sigil, selected && { backgroundColor: colors.selection }]}>
            <Icon name={destination.icon} color={color} size={iconSizesV2.md} />
          </View>
          <Type variant="label" tone={selected ? 'textPrimary' : 'textSecondary'}
            style={[styles.label, !selected && styles.unselected]}>{title}</Type>
        </Pressable>;
      })}
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: strokeV2.hairline },
  row: { flexDirection: 'row' },
  item: { flex: 1, minWidth: 0, minHeight: layoutV2.touchMin, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spaceV2.xxs, paddingVertical: spaceV2.xs, gap: spaceV2.xxs },
  sigil: { width: 38, height: 24, borderRadius: radiusV2.pill, alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center', letterSpacing: 0 },
  unselected: { fontWeight: '600' },
});
