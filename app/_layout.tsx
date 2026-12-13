// Obre l'aplicació quan la base de dades està preparada i protegeix les pestanyes fins a la benvinguda.
import { getLocales } from 'expo-localization';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useRef, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { FieldFeedback } from '../src/components/FieldFeedback';
import { DesignThemeProvider } from '../src/design/ThemeContext';
import { palette, space, typography } from '../src/components/theme';
import { useReducedMotion } from '../src/components/useReducedMotion';
import { Action, Startup } from '../src/components/ui';
import { translations } from '../src/i18n/strings';
import { ExplorationProvider, useAtlasSession } from '../src/services/ExplorationProvider';

// Conservem el fons natiu fins que React pot mostrar la pantalla d'inici, encara que SQLite trigui.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
let splashVisible = true;
function showAtlas() {
  if (!splashVisible) return;
  splashVisible = false;
  SplashScreen.hide();
}

// La pantalla de recuperació no mostra l'excepció ni dades que puguin sortir als registres.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const t = translations[getLocales()[0]?.languageCode === 'es' ? 'es' : 'en'];
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  return <View style={styles.recovery} onLayout={showAtlas}>
    <Text accessibilityRole="alert" style={typography.bodyLight}>{t.unexpectedError}</Text>
    <Action label={t.retry} pending={pending} onPress={() => {
      if (running.current) return;
      running.current = true;
      setPending(true);
      void retry().catch(() => undefined).finally(() => { running.current = false; setPending(false); });
    }} />
  </View>;
}

function Routes() {
  const { ready, welcomed } = useAtlasSession();
  const reduced = useReducedMotion();
  return ready
    ? <DesignThemeProvider overrideReducedMotion={reduced}><FieldFeedback><Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'fade', contentStyle: { backgroundColor: palette.coal } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={welcomed}>
        <Stack.Screen name="(field)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="journal" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="progress" />
        <Stack.Screen name="history" />
        <Stack.Screen name="places" />
        <Stack.Screen name="territories" />
        <Stack.Screen name="summary/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={__DEV__ && welcomed}>
        <Stack.Screen name="geography-diagnostics" />
      </Stack.Protected>
    </Stack></FieldFeedback></DesignThemeProvider>
    : <Startup />;
}

export default function RootLayout() {
  // Expo Router ja mesura els marges de la finestra. Un segon proveïdor pot publicar-ne d'antics en muntar les pestanyes.
  return (
    <View style={styles.root} onLayout={showAtlas}>
      <ExplorationProvider>
        <StatusBar barStyle="light-content" />
        <Routes />
      </ExplorationProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.coal },
  recovery: { flex: 1, justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: palette.coal },
});
