// Manté l'URL històric /explore per al mapa i concentra la navegació en quatre pestanyes.
import { Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { FieldIcon, type FieldIconName } from '../../src/components/FieldIcon';
import { atlasTabBar, dimensions, palette } from '../../src/components/theme';
import { useReducedMotion } from '../../src/components/useReducedMotion';
import { experience } from '../../src/i18n/experience';
import { useAtlasSession } from '../../src/services/ExplorationProvider';

export const unstable_settings = { initialRouteName: 'explore' };

const tabs: { route: string; title: 'map' | 'discover' | 'passport' | 'progress'; icon: FieldIconName }[] = [
  { route: 'explore', title: 'map', icon: 'map' }, { route: 'discover', title: 'discover', icon: 'sun' },
  { route: 'passport', title: 'passport', icon: 'globe' }, { route: 'progress', title: 'progress', icon: 'stats' },
];

export default function FieldLayout() {
  const { lang } = useAtlasSession();
  const words = experience[lang];
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const available = width / Math.max(fontScale, 1);
  // Reservem amplada per als quatre noms. Si no hi caben, cada icona conserva la seva etiqueta accessible.
  const showLabels = available >= 240;
  return (
    <Tabs backBehavior="history" screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'fade',
        freezeOnBlur: true,
        tabBarActiveTintColor: palette.cream, tabBarInactiveTintColor: palette.onDarkMuted,
        tabBarHideOnKeyboard: true, tabBarShowLabel: showLabels, tabBarStyle: atlasTabBar,
        tabBarItemStyle: styles.item, tabBarLabelStyle: styles.label,
      }}>
        {tabs.map(({ route, title, icon }) => <Tabs.Screen key={route} name={route} options={{ title: words[title],
          tabBarAccessibilityLabel: words[title], tabBarIcon: ({ color, focused }) => (
            <View style={[styles.sigil, focused && styles.selected]}><FieldIcon name={icon} color={color} size={19} /></View>
          ),
        }} />)}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  item: { minHeight: dimensions.touch },
  label: { fontSize: 12, fontWeight: '600' },
  sigil: { borderRadius: 15, borderWidth: 1, borderColor: 'transparent', width: 38, height: 26,
    justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: palette.darkRaised, borderColor: palette.gold },
});
