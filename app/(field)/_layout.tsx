// Dona accés a les quatre pestanyes i manté el perfil al capçal de cada pantalla.
import { Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { FieldIcon, type FieldIconName } from '../../src/components/FieldIcon';
import { atlasTabBar, dimensions, palette } from '../../src/components/theme';
import { useReducedMotion } from '../../src/components/useReducedMotion';
import type { StringKey } from '../../src/i18n/strings';
import { useExploration } from '../../src/services/ExplorationProvider';

const tabs: { route: string; title: StringKey; icon: FieldIconName }[] = [
  { route: 'explore', title: 'map', icon: 'map' }, { route: 'journal', title: 'journal', icon: 'journal' },
  { route: 'stats', title: 'stats', icon: 'stats' }, { route: 'achievements', title: 'achievements', icon: 'badge' },
];

export default function FieldLayout() {
  const { t } = useExploration();
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const available = width / fontScale;
  return (
    <Tabs backBehavior="history" screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'fade',
        tabBarActiveTintColor: palette.cream, tabBarInactiveTintColor: palette.onDarkMuted,
        tabBarHideOnKeyboard: true, tabBarShowLabel: available >= 180, tabBarStyle: atlasTabBar,
        tabBarItemStyle: styles.item, tabBarLabelStyle: styles.label,
      }}>
        {tabs.map(({ route, title, icon }) => <Tabs.Screen key={route} name={route} options={{ title: t[title],
          tabBarLabel: title === 'stats' && available < 260 ? t.statsCompact : t[title],
          tabBarAccessibilityLabel: t[title], tabBarIcon: ({ color, focused }) => (
            <View style={[styles.sigil, focused && styles.selected]}><FieldIcon name={icon} color={color} size={19} /></View>
          ),
        }} />)}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  item: { minHeight: dimensions.touch },
  label: { fontSize: 11, fontWeight: '600' },
  sigil: { borderRadius: 15, borderWidth: 1, borderColor: 'transparent', width: 38, height: 26,
    justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: palette.darkRaised, borderColor: palette.darkBorder },
});
