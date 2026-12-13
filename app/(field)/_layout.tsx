// Manté l'URL històric del mapa i ordena les cinc seccions principals.
import { Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { FieldIcon, type FieldIconName } from '../../src/components/FieldIcon';
import { atlasTabBar, dimensions, palette } from '../../src/components/theme';
import { useReducedMotion } from '../../src/components/useReducedMotion';
import { experience } from '../../src/i18n/experience';
import { useAtlasSession } from '../../src/services/ExplorationProvider';

export const unstable_settings = { initialRouteName: 'explore' };

const tabs = [
  { route: 'explore', title: 'map', icon: 'map' },
  { route: 'discover', title: 'discover', icon: 'sun' },
  { route: 'memories', title: 'memories', icon: 'journal' },
  { route: 'passport', title: 'passport', icon: 'globe' },
  { route: 'profile', title: 'profile', icon: 'profile' },
] as const satisfies readonly { route: string; title: keyof typeof experience['en']; icon: FieldIconName }[];

export default function FieldLayout() {
  const { lang } = useAtlasSession();
  const words = experience[lang];
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const available = width / Math.max(fontScale, 1);
  // La barra té cinc columnes. En espais petits mantenim el nom per al lector de pantalla.
  const showLabels = available >= 300;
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
