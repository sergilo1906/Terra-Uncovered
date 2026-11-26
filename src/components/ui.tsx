// Defineix els elements bàsics de pantalla i els avisos que es comparteixen entre pestanyes.
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useExploration } from '../services/ExplorationProvider';
import { palette, typography } from './theme';

interface ActionProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  compact?: boolean;
}

export function Action({ label, onPress, disabled = false, secondary = false, compact = false }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action, compact && styles.compact, secondary && styles.secondary,
        pressed && styles.pressed, disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Panel({ children }: PropsWithChildren) {
  return <View style={styles.panel}>{children}</View>;
}

export function Page({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={typography.heading}>{title}</Text>
        <ErrorBanner />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ErrorBanner() {
  const { error, t, dismissError } = useExploration();
  if (!error) return null;
  const permissions = error === 'foregroundDenied' || error === 'backgroundDenied';
  return (
    <View style={styles.error}>
      <Text accessibilityRole="alert" style={styles.errorText}>{t[error]}</Text>
      <View style={styles.errorActions}>
        {permissions && <Action label={t.systemSettings} onPress={() => { void Linking.openSettings(); }} compact secondary />}
        <Action label={t.dismiss} onPress={dismissError} compact secondary />
      </View>
    </View>
  );
}

export function Startup() {
  const { error, load, t } = useExploration();
  return (
    <SafeAreaView style={styles.startup}>
      <Text style={typography.heading}>Terra Uncovered</Text>
      {error ? <>
        <Text accessibilityRole="alert" style={styles.errorText}>{t[error]}</Text>
        <Action label={t.retry} onPress={() => { void load(); }} />
      </> : <ActivityIndicator color={palette.gold} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.background },
  content: { padding: 22, paddingTop: 21, paddingBottom: 28, gap: 16 },
  panel: { backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, borderRadius: 10, padding: 18, gap: 10 },
  action: { minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 16, backgroundColor: palette.rust, borderWidth: 1, borderColor: palette.rust },
  compact: { minHeight: 44, paddingHorizontal: 12 },
  secondary: { backgroundColor: palette.panel, borderColor: palette.border },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.48 },
  actionText: { color: palette.panel, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: palette.ink },
  error: { padding: 12, borderRadius: 12, borderColor: palette.border, borderWidth: 1, backgroundColor: palette.panel, gap: 8 },
  errorText: { color: palette.error, fontSize: 14, lineHeight: 20 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  startup: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16, backgroundColor: palette.background },
});
