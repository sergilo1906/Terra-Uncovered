// Defineix el marc de cuir, els fulls de paper i els controls comuns del quadern.
import { useFocusEffect, useRouter } from 'expo-router';
import { type PropsWithChildren, useCallback, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Linking, Platform, Pressable, ScrollView, StyleSheet,
  type StyleProp, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAtlasMessages, useAtlasSession } from '../services/ExplorationProvider';
import { FieldIcon, type FieldIconName } from './FieldIcon';
import { dimensions, foundation, motion, palette, radius, serif, space, typography } from './theme';
import { useReducedMotion } from './useReducedMotion';

interface ActionProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  compact?: boolean;
  icon?: FieldIconName;
  variant?: 'quiet';
}

export function Action({ label, accessibilityLabel, onPress, disabled = false, secondary = false, compact = false, icon, variant }: ActionProps) {
  const quiet = variant === 'quiet';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, compact && styles.compact,
        secondary && styles.secondary, quiet && styles.quiet,
        pressed && (secondary || quiet ? foundation.pressed : styles.pressed), disabled && foundation.disabled]}>
      {icon && <FieldIcon name={icon} size={17} color={secondary && !quiet ? palette.ink : palette.cream} />}
      <Text style={[styles.actionText, secondary && !quiet && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

function HeaderButton({ name, label, onPress }: {
  name: FieldIconName; label: string; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.headerButton, pressed && foundation.pressed]}>
      <FieldIcon name={name} color={palette.gold} />
    </Pressable>
  );
}

export function PaperGrain() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={require('../../assets/atlas-engraving-paper.jpg')} resizeMode="cover" style={styles.grain} />
  </View>;
}

export function Panel({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[foundation.paper, styles.panel, style]}><PaperGrain />{children}</View>;
}

export function FieldMark({ size = 24 }: { size?: number }) {
  return <Image accessible={false} source={require('../../assets/atlas-symbols/compass.png')}
    style={{ width: size, height: size, tintColor: palette.gold }} />;
}

export function FieldHeader({ back, map = false, profile = true, title, detail }: {
  back?: () => void; map?: boolean; profile?: boolean; title?: string; detail?: string;
}) {
  const { t } = useAtlasSession();
  const router = useRouter();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.header, map && styles.mapHeader]}>
      {back ? <HeaderButton name="back" label={t.goBack} onPress={back} /> : map ? <FieldMark size={21} /> : null}
      <View style={styles.headerCopy}>
        {title && <Text accessibilityRole={map ? 'header' : undefined}
          style={[styles.wordmark, map && styles.mapWordmark, map && width < 355 && styles.narrowWordmark]}>{title}</Text>}
        {detail && <Text style={styles.headerDetail}>{detail}</Text>}
      </View>
      {profile && <HeaderButton name="profile" label={t.profileSettings} onPress={() => router.push('/settings')} />}
    </View>
  );
}

export function Page({ title, subtitle, children, back, profile = true, scroll = true, standalone = false }: PropsWithChildren<{
  title?: string; subtitle?: string; back?: () => void; profile?: boolean; scroll?: boolean; standalone?: boolean;
}>) {
  const reduced = useReducedMotion();
  const [entry] = useState(() => new Animated.Value(1));
  useFocusEffect(useCallback(() => {
    entry.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(entry, { toValue: 1, duration: motion.entrance, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [entry, reduced]));
  const heading = <>
    {title && <Text accessibilityRole="header" style={typography.heading}>{title}</Text>}
    {subtitle && <Text style={typography.bodyLight}>{subtitle}</Text>}
    <ErrorBanner />
  </>;
  return (
    <SafeAreaView style={styles.page} edges={standalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      {(back || profile) && <View style={[foundation.column, styles.headerWrap]}><FieldHeader back={back} profile={profile} /></View>}
      <Animated.View style={[styles.page, { opacity: entry.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] }),
        transform: [{ translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }] }]}>
        {scroll ? (
          <ScrollView contentContainerStyle={[foundation.column, foundation.pageContent, styles.content]} keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
            {heading}{children}
          </ScrollView>
        ) : <>
          <View style={[foundation.column, styles.staticHeading]}>{heading}</View>
          {children}
        </>}
      </Animated.View>
    </SafeAreaView>
  );
}

export function EmptyState({ icon = 'empty', title, message, action }: {
  icon?: FieldIconName; title?: string; message: string; action?: { label: string; onPress: () => void };
}) {
  return (
    <Panel style={styles.empty}>
      <View style={styles.emptyMark}><FieldIcon name={icon} color={palette.rust} size={28} /></View>
      {title && <Text accessibilityRole="header" style={[typography.title, styles.center]}>{title}</Text>}
      <Text style={[typography.body, styles.center]}>{message}</Text>
      {action && <Action {...action} compact secondary />}
    </Panel>
  );
}

export function openLocationSettings(servicesDisabled: boolean) {
  if (servicesDisabled && Platform.OS === 'android') {
    void Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS').catch(() => Linking.openSettings()).catch(() => undefined);
  } else void Linking.openSettings().catch(() => undefined);
}

export function ErrorBanner() {
  const { error, t, dismissError } = useAtlasMessages();
  if (!error) return null;
  const permissions = error === 'foregroundDenied' || error === 'backgroundDenied' || error === 'gpsDisabled';
  return (
    <Panel style={styles.error}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorText}>{t[error]}</Text>
      <View style={foundation.actions}>
        {permissions && <Action label={t.systemSettings} onPress={() => openLocationSettings(error === 'gpsDisabled')} compact secondary />}
        <Action label={t.dismiss} onPress={dismissError} compact secondary />
      </View>
    </Panel>
  );
}

export function Startup() {
  const { error, load, t } = useAtlasMessages();
  return (
    <SafeAreaView style={styles.startup}>
      <FieldMark size={43} />
      <Text accessibilityRole="header" style={[typography.heading, styles.center]}>Terra Uncovered</Text>
      {error ? <>
        <Text accessibilityRole="alert" style={[typography.bodyLight, styles.center]}>{t[error]}</Text>
        <Action label={t.retry} onPress={() => { void load(); }} />
      </> : <ActivityIndicator accessibilityLabel={t.loadingRecords} color={palette.gold} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.coal },
  headerWrap: { paddingHorizontal: space.gutter },
  header: { minHeight: dimensions.header, flexDirection: 'row', alignItems: 'center', gap: space.md },
  mapHeader: { paddingLeft: space.md, paddingRight: space.xs, backgroundColor: palette.coal, borderRadius: radius.panel,
    borderWidth: 1, borderColor: palette.darkBorder },
  headerCopy: { flex: 1, paddingVertical: space.xs },
  wordmark: { color: palette.gold, fontFamily: serif, fontSize: 17, fontWeight: '600' },
  headerDetail: { ...typography.metadata, letterSpacing: 0 },
  mapWordmark: { color: palette.cream, fontSize: 21 },
  narrowWordmark: { fontSize: 17 },
  content: { paddingTop: space.lg },
  staticHeading: { paddingHorizontal: space.gutter, paddingTop: space.lg, paddingBottom: space.md, gap: space.sm },
  panel: { overflow: 'hidden', padding: space.lg, gap: space.md },
  grain: { width: '100%', height: '100%', opacity: 0.13 },
  action: { minHeight: dimensions.touch, borderRadius: radius.field, paddingVertical: 10, paddingHorizontal: space.lg,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: space.sm,
    borderWidth: 1, borderColor: palette.rust, backgroundColor: palette.rust },
  compact: { paddingHorizontal: space.md },
  secondary: { backgroundColor: palette.panel, borderColor: palette.border },
  quiet: { backgroundColor: 'transparent', borderColor: palette.darkBorder },
  pressed: { backgroundColor: palette.rustPressed },
  actionText: { color: palette.cream, fontSize: 14, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  secondaryText: { color: palette.ink },
  headerButton: { width: dimensions.touch, height: dimensions.touch, borderRadius: radius.field,
    alignItems: 'center', justifyContent: 'center', backgroundColor: palette.leather },
  empty: { alignItems: 'center', paddingVertical: space.xxl },
  emptyMark: { width: 55, height: 55, borderRadius: 28, borderWidth: 1, borderColor: palette.border,
    alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  error: { padding: space.md, borderColor: palette.error },
  errorText: { ...typography.body, color: palette.error, fontWeight: '600' },
  startup: { flex: 1, padding: space.xxl, justifyContent: 'center', alignItems: 'center', gap: space.lg, backgroundColor: palette.coal },
});
