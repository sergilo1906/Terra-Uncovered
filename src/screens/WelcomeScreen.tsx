// Presenta l'atles abans d'accedir al mapa per primera vegada.
import { Image, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, ErrorBanner } from '../components/ui';
import { palette, serif, typography } from '../components/theme';
import { useExploration } from '../services/ExplorationProvider';

export function WelcomeScreen() {
  const { t, busy, completeWelcome } = useExploration();
  return (
    <View style={styles.background}>
      <StatusBar barStyle="light-content" />
      <Image source={require('../../assets/welcome.jpg')} style={styles.photo} resizeMode="cover" accessible={false} />
      <View style={styles.wash} />
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.brand}>
            <Text style={styles.compass} accessible={false}>✧</Text>
            <Text style={typography.eyebrow}>Terra Uncovered</Text>
          </View>
          <View style={styles.copy}>
            <Text accessibilityRole="header" style={styles.title}>{t.welcomeHeading}</Text>
            <Text style={styles.body}>{t.welcomeBody}</Text>
            <ErrorBanner />
            <Action label={t.welcomeStart} disabled={busy} onPress={completeWelcome} />
            <Text style={styles.privacy}>{t.privacy}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: palette.background },
  photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  wash: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(48,38,28,0.18)' },
  safe: { flex: 1 },
  content: { flexGrow: 1, minHeight: '100%', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 26, gap: 120 },
  brand: { flexDirection: 'row', gap: 10, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, borderRadius: 7 },
  compass: { color: palette.rust, fontSize: 20 },
  copy: { padding: 22, borderRadius: 10, gap: 14, backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1 },
  title: { color: palette.ink, fontFamily: serif, fontSize: 46, lineHeight: 49 },
  body: { ...typography.body, color: palette.ink },
  privacy: { color: palette.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
