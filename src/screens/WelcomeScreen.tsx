// Presenta l'exploració abans que sigui necessari demanar cap permís.
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { Action, ErrorBanner, FieldMark, Panel } from '../components/ui';
import { foundation, palette, radius, serif, space, typography } from '../components/theme';
import type { StringKey } from '../i18n/strings';
import { gpsWords } from '../i18n/gps';
import { useExploration } from '../services/ExplorationProvider';

const steps: [FieldIconName, StringKey][] = [
  ['map', 'welcomeFog'], ['trail', 'welcomeWalk'], ['journal', 'welcomeKeep'], ['shield', 'welcomeControl'],
];

export function WelcomeScreen() {
  const { t, lang, busy, changeAutomatic, completeWelcome } = useExploration();
  const gps = gpsWords[lang];
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 700 && fontScale < 1.4;
  const imageHeight = wide ? 450 : Math.min(300, Math.max(155, height * 0.34));
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={[foundation.column, styles.content]}>
        <View style={styles.brand}><FieldMark size={28} /><Text style={styles.wordmark}>Terra Uncovered</Text></View>
        <View style={[styles.spread, wide && styles.wide]}>
          <View style={[styles.hero, { height: imageHeight }, wide && styles.wideHero]}>
            <Image source={require('../../assets/welcome.jpg')} style={styles.photo} resizeMode="cover" accessible={false} />
            <View pointerEvents="none" style={styles.photoRule} />
          </View>
          <Panel style={styles.leaf}>
            <Text accessibilityRole="header" style={styles.title}>{t.welcomeHeading}</Text>
            <View style={foundation.rule} />
            {steps.map(([icon, key]) => <View key={key} style={styles.step}>
              <FieldIcon name={icon} color={palette.rust} size={21} />
              <Text style={styles.stepCopy}>{t[key]}</Text>
            </View>)}
            <ErrorBanner />
            <Text style={typography.body}>{gps.automaticIntro}</Text>
            <Action label={gps.startAutomatic} disabled={busy} onPress={async () => {
              if (await changeAutomatic(true)) await completeWelcome();
            }} icon="gps" />
            <Action label={t.welcomeStart} disabled={busy} onPress={completeWelcome} icon="map" secondary />
          </Panel>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.coal },
  content: { flexGrow: 1, paddingHorizontal: space.gutter, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  brand: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  wordmark: { color: palette.gold, fontFamily: serif, fontSize: 21, fontWeight: '600' },
  spread: { gap: space.md },
  wide: { flexDirection: 'row', alignItems: 'stretch' },
  hero: { backgroundColor: palette.leather, borderRadius: radius.panel, overflow: 'hidden', borderWidth: 1, borderColor: palette.darkBorder },
  wideHero: { width: '40%', height: 'auto', minHeight: 400 },
  photo: { width: '100%', height: '100%' },
  photoRule: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EED1A774', borderRadius: radius.small },
  leaf: { flexGrow: 1, flexShrink: 1, paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.md },
  title: { ...typography.title, fontSize: 33, lineHeight: 38 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  stepCopy: { ...typography.body, color: palette.ink, flex: 1 },
});
