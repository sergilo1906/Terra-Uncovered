// Defineix les cinc pestanyes i n'agafa els noms de l'idioma actiu.
import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { atlasTabBar, palette } from '../../src/components/theme';
import type { StringKey } from '../../src/i18n/strings';
import { useExploration } from '../../src/services/ExplorationProvider';

const tabs: { route: string; title: StringKey; symbol: string }[] = [
  { route: 'explore', title: 'map', symbol: '⌖' },
  { route: 'stats', title: 'stats', symbol: '▥' },
  { route: 'journal', title: 'journal', symbol: '▤' },
  { route: 'achievements', title: 'achievements', symbol: '✦' },
  { route: 'settings', title: 'settings', symbol: '⚙' },
];

export default function FieldLayout() {
  const { t } = useExploration();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: palette.rust,
      tabBarInactiveTintColor: palette.muted,
      tabBarStyle: atlasTabBar,
      tabBarLabelStyle: styles.label,
    }}>
      {tabs.map(({ route, title, symbol }) => (
        <Tabs.Screen key={route} name={route} options={{
          title: t[title],
          tabBarIcon: ({ color }) => <Text accessible={false} style={[styles.icon, { color }]}>{symbol}</Text>,
        }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '600' },
  icon: { fontSize: 21, lineHeight: 25 },
});
