// Obre l'aplicació quan la base de dades està preparada i protegeix les pestanyes fins a la benvinguda.
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { palette } from '../src/components/theme';
import { Startup } from '../src/components/ui';
import { ExplorationProvider, useExploration } from '../src/services/ExplorationProvider';

function Routes() {
  const { ready, welcomed } = useExploration();
  return ready
    ? <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={welcomed}>
        <Stack.Screen name="(field)" />
      </Stack.Protected>
    </Stack>
    : <Startup />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ExplorationProvider>
        <StatusBar barStyle="dark-content" />
        <Routes />
      </ExplorationProvider>
    </SafeAreaProvider>
  );
}
