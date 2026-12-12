// Superfícies que mostren estat i contingut amb la mateixa jerarquia.
import { useEffect, useRef, useState, type ComponentRef, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Animated, Easing, findNodeHandle, Image, Modal as NativeModal, Pressable, ScrollView, StyleSheet, View,
  type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDesignTheme } from '../../design/ThemeContext';
import type { IconNameV2 } from '../../design/icons';
import { layoutV2, motionV2, radiusV2, spaceV2 } from '../../design/tokens';
import { Badge, Button, Card, Icon, IconButton, Progress, SectionHeader, Type, type Tone } from './Primitives';

export function BrandEmblem({ size = 48 }: { size?: number }) {
  return <Image accessible={false} source={require('../../../assets/brand/terra-emblem.png')}
    style={{ width: size, height: size, borderRadius: size * (224 / 1024) }} resizeMode="contain" />;
}

export function StateBlock({ title, detail, action, onAction, kind = 'empty', icon }: {
  title: string; detail: string; action?: string; onAction?: () => void;
  kind?: 'empty' | 'error' | 'loading' | 'permission'; icon?: IconNameV2;
}) {
  const { colors } = useDesignTheme();
  return <View style={screenStyles.state} accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
    accessibilityState={{ busy: kind === 'loading' }}>
    <Icon name={icon ?? (kind === 'error' ? 'warning' : kind === 'permission' ? 'shield' : 'empty')} size={28}
      color={kind === 'error' ? colors.error : colors.accentEditorial} />
    <Type header variant="heading">{title}</Type>
    <Type tone="textSecondary">{detail}</Type>
    {kind === 'loading' && <Skeleton />}
    {action && onAction && <Button variant="secondary" label={action} onPress={onAction} />}
  </View>;
}

export function Skeleton() {
  const { colors } = useDesignTheme();
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={screenStyles.skeleton}>
    {(['100%', '69%', '83%'] as const).map((width) => <View key={width}
      style={{ width, height: 11, backgroundColor: colors.progressTrack, borderRadius: radiusV2.sm }} />)}
  </View>;
}

export function Toast({ label, closeLabel, dismiss, tone = 'info' }: {
  label: string; closeLabel: string; dismiss: () => void; tone?: Tone;
}) {
  return <Card><View style={screenStyles.row}>
    <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
      <Badge label={label} tone={tone} icon={tone === 'error' ? 'warning' : 'check'} />
    </View>
    <IconButton icon="close" label={closeLabel} onPress={dismiss} />
  </View></Card>;
}

export function Overlay({ children, title, closeLabel, onClose, sheet = false }: PropsWithChildren<{
  title: string; closeLabel: string; onClose: () => void; sheet?: boolean;
}>) {
  const { colors, reducedMotion } = useDesignTheme();
  const [entry] = useState(() => new Animated.Value(0));
  const heading = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const animation = Animated.timing(entry, {
      toValue: 1, duration: reducedMotion ? 0 : sheet ? motionV2.duration.sheet : motionV2.duration.fast,
      easing: Easing.bezier(...motionV2.easing.enter), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [entry, reducedMotion, sheet]);
  return <NativeModal transparent visible animationType="none" supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}
    onRequestClose={onClose} onShow={() => {
    const node = findNodeHandle(heading.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }}>
    <SafeAreaView style={[screenStyles.overlay, { backgroundColor: colors.scrim, justifyContent: sheet ? 'flex-end' : 'center' }]}>
      <Pressable onPress={onClose} accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} />
      <Animated.View accessibilityViewIsModal style={[screenStyles.panel, { backgroundColor: colors.surfaceElevated, opacity: entry,
        transform: [{ translateY: reducedMotion ? 0 : entry.interpolate({ inputRange: [0, 1], outputRange: [motionV2.translate.sheet, 0] }) }] }]}>
        <View ref={heading} accessible accessibilityRole="header" accessibilityLabel={title}>
          <Type variant="titleSecondary">{title}</Type>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spaceV2.md }}>{children}</ScrollView>
        <Button label={closeLabel} variant="quiet" icon="close" onPress={onClose} />
      </Animated.View>
    </SafeAreaView>
  </NativeModal>;
}

type SealState = 'visited' | 'unlocked' | 'historical' | 'pending' | 'completed';
const sealStyles: Record<SealState, { tone: Tone; icon: IconNameV2; border: 'solid' | 'dashed' | 'dotted' }> = {
  visited: { tone: 'success', icon: 'pin', border: 'solid' },
  unlocked: { tone: 'warning', icon: 'territory', border: 'solid' },
  historical: { tone: 'info', icon: 'calendar', border: 'dashed' },
  pending: { tone: 'info', icon: 'lock', border: 'dotted' },
  completed: { tone: 'success', icon: 'check', border: 'solid' },
};

export function PassportStamp({ name, label, state, emblem, detail }: {
  name: string; label: string; state: SealState; emblem: IconNameV2; detail?: string;
}) {
  const { colors } = useDesignTheme();
  const recipe = sealStyles[state];
  const ink = colors[recipe.tone];
  return <View accessible accessibilityLabel={[name, label, detail].filter(Boolean).join('. ')}
    style={[screenStyles.seal, { borderStyle: recipe.border, borderColor: ink, backgroundColor: colors[`${recipe.tone}Bg`] }]}>
    <Icon name={emblem} size={28} color={ink} />
    <Type variant="titleSecondary" style={{ color: ink, textAlign: 'center' }}>{name}</Type>
    <Badge label={label} tone={recipe.tone} icon={recipe.icon} />
    {!!detail && <Type tone="textSecondary" style={{ textAlign: 'center' }}>{detail}</Type>}
  </View>;
}

export function AchievementCard({ title, summary, progress, state }: { title: string; summary: string; progress: number; state: string }) {
  return <Card><SectionHeader title={title} /><Type tone="textSecondary">{summary}</Type>
    <Badge label={state} tone={progress >= 1 ? 'success' : 'info'} icon={progress >= 1 ? 'check' : 'lock'} />
    <Progress label={title} value={progress} /></Card>;
}

export function MemoryCard({ title, details, image, action, onPress }: {
  title: string; details: string; image?: ImageSourcePropType; action: string; onPress: () => void;
}) {
  return <Card editorial>
    {image && <Image accessible={false} resizeMode="cover" source={image} style={screenStyles.photo} />}
    <SectionHeader title={title} /><Type tone="textSecondary">{details}</Type>
    <Button label={action} onPress={onPress} variant="quiet" icon="chevron" />
  </Card>;
}

export function DiscoveryCard({ title, detail, label, icon, action, onPress }: {
  title: string; detail: string; label: string; icon: IconNameV2; action: string; onPress: () => void;
}) {
  return <Card editorial><Badge label={label} icon={icon} /><SectionHeader title={title} />
    <Type tone="textSecondary">{detail}</Type><Button label={action} onPress={onPress} icon="chevron" variant="quiet" /></Card>;
}

export function TrackingIndicator({ label, state }: { label: string; state: 'active' | 'idle' | 'issue' }) {
  return <Badge label={label} tone={state === 'active' ? 'success' : state === 'issue' ? 'warning' : 'info'}
    icon={state === 'active' ? 'locate' : state === 'issue' ? 'warning' : 'compass'} />;
}

const screenStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spaceV2.sm },
  state: { alignItems: 'flex-start', gap: spaceV2.sm, paddingVertical: spaceV2.md },
  skeleton: { alignSelf: 'stretch', gap: spaceV2.sm, paddingVertical: spaceV2.sm },
  overlay: { flex: 1, padding: spaceV2.lg },
  panel: { padding: spaceV2.xl, gap: spaceV2.md, width: '100%', maxWidth: layoutV2.maxContentWidth, maxHeight: '95%',
    alignSelf: 'center', borderRadius: radiusV2.sheet },
  seal: { alignItems: 'center', gap: spaceV2.sm, padding: spaceV2.md, borderWidth: 2, borderRadius: radiusV2.lg,
    flexGrow: 1, flexBasis: 144, minWidth: 0 },
  photo: { width: '100%', aspectRatio: 1.65, borderRadius: radiusV2.sm },
});
