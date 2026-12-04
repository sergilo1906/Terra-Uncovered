// L'usuari pot veure tot l'atles abans de decidir si vol donar accés a la ubicació.
import { useFocusEffect } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { Action, BrandSignature, ErrorBanner } from '../components/ui';
import { foundation, palette, radius, space, typography } from '../components/theme';
import { experience } from '../i18n/experience';
import { gpsWords } from '../i18n/gps';
import { betaMetricsAvailable } from '../services/betaMetrics';
import { useExploration } from '../services/ExplorationProvider';
import { BetaDiagnostics, betaTitle } from './BetaDiagnostics';

const world = require('../../assets/atlas-welcome-world.png');
const engraving = require('../../assets/atlas-welcome-engraving.png');
const stepIcons: FieldIconName[] = ['map', 'trail', 'territory', 'gps'];

export function WelcomeScreen() {
  const { t, lang, busy, changeAutomatic, completeWelcome } = useExploration();
  const [step, setStep] = useState(0);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const finishing = useRef(false);
  const [opening, setOpening] = useState<'map' | 'automatic'>();
  const blocked = busy || opening !== undefined;
  const words = experience[lang];
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 750 && fontScale <= 1.45;
  const plate = wide ? Math.min(width - 2 * space.gutter, 920) * .46 : width - 2 * space.gutter;
  const artHeight = step === 0 ? Math.round(Math.min(plate / 2, height * (fontScale > 1.5 ? 0.23 : 0.42)))
    : wide ? 345 : Math.min(248, Math.max(120, height * 0.28));
  const last = step === words.welcome.length - 1;
  const [title, description] = words.welcome[step];

  const show = useCallback((next: number) => {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blocked) return true;
      if (step === 0) return false;
      show(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [blocked, show, step]));

  // El procés de permisos pot obrir una finestra del sistema. Només n'engeguem un.
  async function finish(mode: 'map' | 'automatic') {
    if (busy || finishing.current) return;
    finishing.current = true;
    setOpening(mode);
    try {
      if (mode === 'map' || await changeAutomatic(true)) await completeWelcome();
    } finally {
      finishing.current = false;
      setOpening(undefined);
    }
  }

  return <SafeAreaView style={styles.screen}>
    <ScrollView ref={scroll} contentContainerStyle={[foundation.column, styles.content, wide && styles.wideContent]}>
      <BrandSignature />
      <View style={[styles.spread, wide && styles.wide]}>
        <View style={[styles.hero, wide && styles.wideHero, { height: artHeight }]}>
          <Image source={step === 0 ? world : engraving} fadeDuration={0}
            style={styles.art} resizeMode={step === 0 ? 'contain' : 'cover'} accessible={false} />
          <View pointerEvents="none" style={styles.artRule} />
        </View>
        <View style={styles.leaf}>
          <View style={styles.stepHeader}>
            <FieldIcon name={stepIcons[step]} size={19} color={palette.gold} />
            <View style={styles.steps} accessible accessibilityLabel={`${words.step} ${step + 1} / ${words.welcome.length}`}>
              {words.welcome.map(([label], index) => <View key={label}
                style={[styles.stepLine, index === step && styles.stepCurrent]} />)}
            </View>
          </View>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={typography.heading}>{title}</Text>
          <Text style={typography.bodyLight}>{description}</Text>
          <ErrorBanner />
          <View style={styles.buttons}>
            {last ? <>
              <Action label={words.openMap} disabled={blocked} pending={opening === 'map'} icon="map" onPress={() => finish('map')} />
              <Action label={gpsWords[lang].startAutomatic} secondary icon="gps" disabled={blocked}
                pending={opening === 'automatic'} onPress={() => finish('automatic')} />
            </> : <>
              <Action label={words.next} disabled={blocked} onPress={() => show(step + 1)} />
              <Action label={words.skip} disabled={blocked} pending={opening === 'map'} secondary onPress={() => finish('map')} />
            </>}
            {step > 0 && <Action label={t.goBack} icon="back" disabled={blocked} variant="quiet" onPress={() => show(step - 1)} />}
            {betaMetricsAvailable && step === 0 && <Action label={betaTitle[lang]} secondary disabled={blocked}
              onPress={() => setShowDiagnostics((open) => !open)} />}
          </View>
          {betaMetricsAvailable && step === 0 && showDiagnostics && <BetaDiagnostics lang={lang} welcome />}
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.coal },
  content: { padding: space.gutter, gap: space.xl, flexGrow: 1, justifyContent: 'center' },
  wideContent: { maxWidth: 960 },
  spread: { gap: space.xl },
  wide: { flexDirection: 'row', alignItems: 'center' },
  hero: { backgroundColor: palette.leather, borderRadius: radius.panel, overflow: 'hidden', borderWidth: 1, borderColor: palette.darkBorder },
  wideHero: { width: '46%' },
  art: { width: '100%', height: '100%' },
  artRule: { position: 'absolute', top: 7, right: 7, bottom: 7, left: 7,
    borderWidth: StyleSheet.hairlineWidth, borderColor: palette.insetBrass },
  leaf: { gap: space.md, flexShrink: 1, flexGrow: 1 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  steps: { flexDirection: 'row', gap: space.xs },
  stepLine: { width: 14, height: 3, backgroundColor: palette.darkBorder },
  stepCurrent: { width: 27, backgroundColor: palette.gold },
  buttons: { gap: space.sm, marginTop: space.sm },
});
