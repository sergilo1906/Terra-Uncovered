// Defineix el marc de cuir, els fulls de paper i els controls comuns del quadern.
import { useFocusEffect, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, StatusBar, StyleSheet,
  type StyleProp, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAtlasMessages, useAtlasSession } from '../services/ExplorationProvider';
import { FieldIcon, type FieldIconName } from './FieldIcon';
import { dimensions, foundation, palette, radius, serif, space, typography } from './theme';
import { useDesignTheme } from '../design/ThemeContext';
import { spaceV2 } from '../design/tokens';
import { Button, IconButton as NavigationButton, Type } from './v2/Primitives';

import { StateBlock } from './v2/Surfaces';

// Les fitxes antigues encara fan servir tinta sobre paper. El context només afecta el cos editorial.
export const EditorialPageContext = createContext(false);

interface ActionProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  pending?: boolean;
  secondary?: boolean;
  compact?: boolean;
  icon?: FieldIconName;
  variant?: 'quiet' | 'destructive';
}

const classicIcons = {
  gps: 'locate', journal: 'memories', badge: 'stamp', sun: 'explore',
  map: 'map', stats: 'stats', profile: 'profile', chevron: 'chevron', back: 'back',
  trail: 'trail', globe: 'globe', territory: 'territory', shield: 'shield', empty: 'empty',
  lock: 'lock', check: 'check', pin: 'pin',
} as const satisfies Record<FieldIconName, import('../design/icons').IconNameV2>;

export function Action({ label, accessibilityLabel, onPress, disabled = false, pending = false,
  secondary = false, compact = false, icon, variant }: ActionProps) {
  const editorial = useContext(EditorialPageContext);
  if (editorial && variant !== 'destructive') return <Button label={label} accessibilityLabel={accessibilityLabel}
    onPress={onPress} disabled={disabled} pending={pending} icon={icon && classicIcons[icon]}
    variant={variant === 'quiet' ? 'quiet' : secondary ? 'secondary' : 'primary'} compact={compact} />;
  const quiet = variant === 'quiet', destructive = variant === 'destructive';
  const hasPaper = (secondary || destructive) && !quiet;
  const blocked = disabled || pending;
  const ink = blocked ? hasPaper ? palette.disabledInk : palette.onDarkMuted
    : destructive ? palette.error : hasPaper ? palette.ink : palette.cream;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: blocked, busy: pending }} disabled={blocked}
      onPress={onPress} style={({ pressed }) => [styles.action, compact && styles.compact,
        hasPaper && styles.secondary, quiet && styles.quiet, destructive && styles.destructive,
        pressed && (hasPaper ? styles.pressedPaper : quiet ? styles.pressedQuiet : styles.pressed),
        blocked && (hasPaper ? styles.disabledPaper : styles.disabledDark)]}>
      {pending ? <ActivityIndicator accessible={false} color={ink} size="small" />
        : icon && <FieldIcon name={icon} size={17} color={ink} />}
      <Text style={[styles.actionText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, disabled = false }: {
  name: FieldIconName; label: string; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.headerButton, pressed && styles.pressedQuiet, disabled && styles.disabledDark]}>
      <FieldIcon name={name} color={disabled ? palette.onDarkMuted : palette.gold} />
    </Pressable>
  );
}

export function PaperGrain() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={require('../../assets/atlas-engraving-paper.jpg')} resizeMode="cover" style={styles.grain} />
  </View>;
}

export function Panel({ children, style, textured = false }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; textured?: boolean }>) {
  return <EditorialPageContext.Provider value={false}><View style={[foundation.paper, styles.panel, style]}>
    {textured && <PaperGrain />}{children}</View></EditorialPageContext.Provider>;
}

export function FieldMark({ size = 24 }: { size?: number }) {
  return <Image accessible={false} source={require('../../assets/atlas-symbols/compass.png')}
    style={{ width: size, height: size, tintColor: palette.gold }} />;
}

// La signatura fa servir el símbol original. El nom és text i conserva l'escalat del sistema.
export function BrandSignature({ onPaper = false }: { onPaper?: boolean }) {
  return <View style={styles.signature}>
    <Image accessible={false} source={require('../../assets/atlas-symbols/compass.png')}
      style={{ width: 26, height: 26, tintColor: onPaper ? palette.rust : palette.gold }} />
    <Text style={[typography.wordmark, styles.brandName, onPaper && styles.brandInk]}>Terra Uncovered</Text>
  </View>;
}

export function FieldHeader({ back, backLabel, map = false, profile = true, title, detail }: {
  back?: () => void; backLabel?: string; map?: boolean; profile?: boolean; title?: string; detail?: string;
}) {
  const { t } = useAtlasSession();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  return (
    <View style={[styles.header, map && styles.mapHeader]}>
      {back ? <IconButton name="back" label={backLabel ?? t.goBack} onPress={back} /> : map ? <FieldMark size={21} /> : null}
      <View style={styles.headerCopy}>
        {title && <Text accessibilityRole={map ? 'header' : undefined}
          style={[styles.wordmark, map && styles.mapWordmark, map && width / fontScale < 355 && styles.narrowWordmark]}>{title}</Text>}
        {detail && <Text style={styles.headerDetail}>{detail}</Text>}
      </View>
      {profile && <IconButton name="profile" label={t.profileSettings} onPress={() => router.navigate('/settings')} />}
    </View>
  );
}

export function Page({ title, subtitle, children, back, profile = true, scroll = true, standalone = false,
  navigationHeader = false, headingAction, context, editorial = false, locationAlerts = true }: PropsWithChildren<{
  title?: string; subtitle?: string; back?: () => void; profile?: boolean; scroll?: boolean; standalone?: boolean;
  navigationHeader?: boolean; headingAction?: ReactNode; context?: ReactNode; editorial?: boolean; locationAlerts?: boolean;
}>) {
  const { t } = useAtlasSession();
  const { colors, isDark } = useDesignTheme();
  const { height, fontScale } = useWindowDimensions();
  const integrated = navigationHeader || !!back;
  const scrollContext = scroll && (height < 525 || fontScale >= 1.7);
  useFocusEffect(useCallback(() => {
    if (!integrated) return;
    const entry = StatusBar.pushStackEntry({ barStyle: isDark ? 'light-content' : 'dark-content' });
    return () => StatusBar.popStackEntry(entry);
  }, [integrated, isDark]));
  const heading = <>
    {!integrated && title && <Text accessibilityRole="header" style={typography.heading}>{title}</Text>}
    {!integrated && subtitle && <Text style={typography.bodyLight}>{subtitle}</Text>}
    <ErrorBanner location={locationAlerts} />
  </>;
  // El contingut antic continua amb la seva paleta. La capçalera usa els tokens del tema actiu.
  return (
    <SafeAreaView style={[styles.page, integrated && { backgroundColor: colors.bgPrimary }]}
      edges={standalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      {integrated ? <View style={[styles.navigationSurface, { borderColor: colors.divider }]}>
        <View style={[foundation.column, styles.navigationContent]}>
          <View style={styles.navigationRow}>
            {back && <NavigationButton icon="back" label={t.goBack} onPress={back} />}
            <View style={styles.navigationCopy}>
              {title && <Type header variant={back ? 'heading' : 'titlePrimary'}>{title}</Type>}
              {subtitle && <Type variant="bodySecondary" tone="textSecondary">{subtitle}</Type>}
            </View>
            {headingAction}
          </View>
          {!scrollContext && context}
        </View>
      </View> : profile && <View style={[foundation.column, styles.headerWrap]}><FieldHeader profile /></View>}
      <EditorialPageContext.Provider value={editorial}>
      <View style={[styles.page, editorial && { backgroundColor: colors.bgPrimary }]}>
        {scroll ? (
          <ScrollView contentContainerStyle={[foundation.column, foundation.pageContent, styles.content]} keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
            {scrollContext && context}{heading}{children}
          </ScrollView>
        ) : <>
          {!integrated ? <View style={[foundation.column, styles.staticHeading]}>{heading}</View> : <ErrorBanner location={locationAlerts} />}
          {children}
        </>}
      </View>
      </EditorialPageContext.Provider>
    </SafeAreaView>
  );
}

export function EmptyState({ icon = 'empty', title, message, action }: {
  icon?: FieldIconName; title?: string; message: string; action?: { label: string; onPress: () => void };
}) {
  const editorial = useContext(EditorialPageContext);
  if (editorial) return <StateBlock title={title ?? message} detail={title ? message : undefined}
    icon={classicIcons[icon]} action={action?.label} onAction={action?.onPress} />;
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

export function ErrorBanner({ location = true }: { location?: boolean } = {}) {
  const { error, t, dismissError } = useAtlasMessages();
  if (!error) return null;
  const permissions = error === 'foregroundDenied' || error === 'backgroundDenied' || error === 'gpsDisabled';
  if (!location && (permissions || error === 'gpsApproximate')) return null;
  return (
    <Panel style={styles.error}>
      <View style={styles.errorLine}>
        <FieldIcon name={permissions ? 'gps' : 'shield'} color={palette.error} size={19} />
        <Text accessibilityRole="alert" style={styles.errorText}>{t[error]}</Text>
      </View>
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
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.startup}>
        <Image accessible={false} source={require('../../assets/brand/terra-emblem.png')} fadeDuration={0} style={styles.startupMark} />
        <Text accessibilityRole="header" style={[typography.wordmark, styles.center]}>Terra Uncovered</Text>
        {error ? <>
          <Text accessibilityRole="alert" style={[typography.bodyLight, styles.center]}>{t[error]}</Text>
          <Action label={t.retry} onPress={() => { void load(); }} />
        </> : <View accessible accessibilityLabel={t.loadingRecords} accessibilityState={{ busy: true }} style={styles.startupStatus}>
          <ActivityIndicator accessible={false} color={palette.gold} />
          <Text style={[typography.bodyLight, styles.center]}>{t.loadingRecords}</Text>
        </View>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.coal },
  headerWrap: { paddingHorizontal: space.gutter },
  navigationSurface: { borderBottomWidth: StyleSheet.hairlineWidth },
  navigationContent: { paddingHorizontal: spaceV2.gutter, paddingVertical: spaceV2.sm, gap: spaceV2.sm },
  navigationRow: { minHeight: dimensions.touch, flexDirection: 'row', alignItems: 'center', gap: spaceV2.sm },
  navigationCopy: { flex: 1, minWidth: 0 },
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
  grain: { width: '100%', height: '100%', opacity: 0.1 },
  signature: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  brandName: { flexShrink: 1 },
  brandInk: { color: palette.ink },
  action: { minHeight: dimensions.touch, maxWidth: '100%', borderRadius: radius.field, paddingVertical: space.sm, paddingHorizontal: space.lg,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: space.sm,
    borderWidth: 1, borderColor: palette.rust, backgroundColor: palette.rust },
  compact: { paddingHorizontal: space.md },
  secondary: { backgroundColor: palette.panel, borderColor: palette.controlBorder },
  quiet: { backgroundColor: 'transparent', borderColor: palette.darkBorder },
  destructive: { borderColor: palette.error },
  pressedPaper: { backgroundColor: palette.pressedPaper },
  pressedQuiet: { backgroundColor: palette.darkRaised },
  pressed: { backgroundColor: palette.rustPressed },
  disabledPaper: { backgroundColor: palette.disabledPaper, borderColor: palette.border },
  disabledDark: { backgroundColor: palette.disabledDark, borderColor: palette.darkBorder },
  actionText: { ...typography.label, textAlign: 'center', flexShrink: 1 },
  headerButton: { width: dimensions.touch, height: dimensions.touch, borderRadius: radius.field,
    alignItems: 'center', justifyContent: 'center', backgroundColor: palette.leather },
  empty: { alignItems: 'center', paddingVertical: space.xxl },
  emptyMark: { width: 55, height: 55, borderRadius: 28, borderWidth: 1, borderColor: palette.border,
    alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  error: { padding: space.md, borderColor: palette.error },
  errorLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  errorText: { ...typography.body, flex: 1, color: palette.error, fontWeight: '600' },
  startup: { flexGrow: 1, padding: space.lg, justifyContent: 'center', alignItems: 'center', gap: space.sm, backgroundColor: palette.coal },
  startupMark: { width: 144, height: 144 },
  startupStatus: { alignItems: 'center', gap: space.sm },
});
