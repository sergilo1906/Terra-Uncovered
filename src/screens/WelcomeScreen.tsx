// Presenta l'atles i desa el pas de permís abans d'obrir-lo.
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Type } from '../components/v2/Primitives';
import { BrandEmblem } from '../components/v2/Surfaces';
import { ErrorBanner } from '../components/ui';
import { palette } from '../components/theme';
import { useDesignTheme } from '../design/ThemeContext';
import { layoutV2, radiusV2, spaceV2 } from '../design/tokens';
import { discoveryCopy } from '../i18n/discoveries';
import { betaMetricsAvailable } from '../services/betaMetrics';
import { useExploration } from '../services/ExplorationProvider';
import { BetaDiagnostics, betaTitle } from './BetaDiagnostics';

const world = require('../../assets/atlas-welcome-world.png');

export function WelcomeScreen() {
  const { t, lang, busy, changeAutomatic, completeWelcome, showWelcomeLocation, welcomeStage } = useExploration();
  const { colors } = useDesignTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const words = discoveryCopy[lang];
  const location = welcomeStage === 'location';
  const wide = width >= 720 && fontScale < 1.5;
  const [diagnostics, setDiagnostics] = useState(false);
  const finishing = useRef(false);

  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (!location) return false;
      void showWelcomeLocation(false);
      return true;
    });
    return () => back.remove();
  }, [busy, location, showWelcomeLocation]));

  async function openAtlas(explore: boolean) {
    if (busy || finishing.current) return;
    finishing.current = true;
    try {
      // La sol·licitud de localització es pot completar al mapa. Només activem captura mentre és visible.
      if (await completeWelcome() && explore) await changeAutomatic(true, 'foreground');
    } finally { finishing.current = false; }
  }

  // Les franges del sistema comparteixen el fons fosc d'arrencada en tots dos temes.
  return <SafeAreaView style={styles.screen}>
    <ScrollView style={{ backgroundColor: colors.bgPrimary }} contentContainerStyle={styles.center} key={location ? 'location' : 'story'}>
      <View style={[styles.content, wide && styles.wide]}>
        <View style={[styles.hero, wide && styles.wideHero]}>
          <BrandEmblem size={68} />
          <Type variant="label" tone="accentEditorial">Terra Uncovered</Type>
          <Image accessible={false} source={world} resizeMode="contain" fadeDuration={0}
            style={[styles.image, { height: Math.min(wide ? 300 : 225, height * (fontScale >= 1.5 ? 0.21 : 0.31)) }]} />
        </View>
        <View style={styles.leaf}>
          <Type variant="label" tone="accentEditorial">{words.motto}</Type>
          <Type variant="display" header>{location ? words.permission : words.welcome}</Type>
          <Type variant="body" tone="textSecondary">{location ? words.permissionBody : words.welcomeBody}</Type>
          <ErrorBanner />
          <View style={styles.actions}>
            <Button icon={location ? 'locate' : 'compass'} pending={busy} label={location ? words.startHere : words.begin}
              onPress={() => { if (location) void openAtlas(true); else void showWelcomeLocation(true); }} />
            <Button variant="quiet" icon="map" disabled={busy} label={words.browse} onPress={() => { void openAtlas(false); }} />
            {location && <Button variant="quiet" disabled={busy} label={t.goBack}
              onPress={() => { void showWelcomeLocation(false); }} />}
            {betaMetricsAvailable && !location && <Button variant="quiet" label={betaTitle[lang]}
              onPress={() => setDiagnostics((open) => !open)} />}
          </View>
          {betaMetricsAvailable && !location && diagnostics && <BetaDiagnostics lang={lang} welcome />}
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.coal },
  center: { flexGrow: 1, justifyContent: 'center', padding: spaceV2.xl },
  content: { alignSelf: 'center', width: '100%', maxWidth: layoutV2.maxTabletWidth, gap: spaceV2.xl },
  wide: { flexDirection: 'row', alignItems: 'center' },
  hero: { gap: spaceV2.sm, alignItems: 'center', justifyContent: 'center' },
  wideHero: { width: '44%', flexShrink: 0 },
  image: { width: '100%', minWidth: 130, borderRadius: radiusV2.md },
  leaf: { flexGrow: 1, flexShrink: 1, gap: spaceV2.sm, minWidth: 0 },
  actions: { gap: spaceV2.sm, marginTop: spaceV2.sm },
});
