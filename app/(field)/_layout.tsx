// Conservem les rutes històriques i deixem que el navegador mantingui cada pestanya.
import { Tabs } from 'expo-router';
import { FieldTabBar, fieldTabs } from '../../src/components/FieldTabBar';
import { motionV2 } from '../../src/design/tokens';
import { useDesignTheme } from '../../src/design/ThemeContext';
import { experience } from '../../src/i18n/experience';
import { useAtlasSession } from '../../src/services/ExplorationProvider';

export const unstable_settings = { initialRouteName: 'explore' };

export default function FieldLayout() {
  const { lang } = useAtlasSession();
  const { colors, reducedMotion } = useDesignTheme();
  const words = experience[lang];
  return <Tabs backBehavior="history" detachInactiveScreens={false} tabBar={renderFieldTabBar}
    screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade', freezeOnBlur: true,
      transitionSpec: { animation: 'timing', config: { duration: reducedMotion ? motionV2.duration.instant : motionV2.duration.fast } },
      sceneStyle: { backgroundColor: colors.bgPrimary } }}>
    {fieldTabs.map(({ route, title }) => <Tabs.Screen key={route} name={route}
      options={{ title: words[title], tabBarAccessibilityLabel: words[title] }} />)}
  </Tabs>;
}

function renderFieldTabBar(props: React.ComponentProps<typeof FieldTabBar>) {
  return <FieldTabBar {...props} />;
}
