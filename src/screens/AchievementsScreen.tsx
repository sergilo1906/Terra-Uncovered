// Ordena les fites en un full de segells i emfatitza les que s'acaben d'obtenir.
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress } from '../components/AtlasFields';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { foundation, motion, palette, radius, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel } from '../components/ui';
import { Badge as StatusBadge, Progress, Type } from '../components/v2/Primitives';
import { Overlay } from '../components/v2/Surfaces';
import { useReducedMotion } from '../components/useReducedMotion';
import { experience } from '../i18n/experience';
import { gamification } from '../i18n/gamification';
import { database } from '../database/database';
import { knownStampDate } from '../database/discoveryLedger';
import { achievementProgress, achievements } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatDate, formatSquareKilometers, formatKilometers, formatNumber } from '../utils/format';
import { routeText } from '../utils/routeParams';

type Badge = typeof achievements[number];
type Status = 'highlights' | 'all' | 'earned' | 'remaining';
const symbols: Record<Badge['metric'], FieldIconName> = {
  meters: 'trail', cells: 'map', countries: 'globe', days: 'sun', trips: 'journal', area: 'territory',
  regions: 'map', cities: 'pin', activeWeeks: 'sun', completedLongest: 'trail',
};

function Seal({ icon, earned, large = false, variant = 0 }: { icon: FieldIconName; earned: boolean; large?: boolean; variant?: number }) {
  const size = large ? 70 : 55;
  const edge = variant === 1 ? 14 : size / 2;
  return (
    <View accessible={false} style={[styles.seal, earned && styles.sealEarned, { width: size, height: size, borderRadius: edge }]}>
      <View style={[styles.sealInset, earned && styles.sealInsetEarned, variant === 2 && styles.sealGrooves, { borderRadius: edge }]} />
      <FieldIcon name={icon} color={earned ? palette.cream : palette.muted} size={large ? 31 : 24} />
      {!large && <View style={[styles.clasp, earned && styles.claspEarned]}>
        <FieldIcon name={earned ? 'check' : 'lock'} size={12} color={earned ? palette.ink : palette.muted} />
      </View>}
    </View>
  );
}

export function AchievementsScreen() {
  const { t, lang, units, stats, unlockedBadges, scope, fogEpoch, appActive, gps } = useExploration();
  const copy = experience[lang];
  const passport = gamification[lang];
  const router = useRouter();
  const { achievement } = useLocalSearchParams<{ achievement?: string }>();
  const [detail, setDetail] = useState(() => routeText(achievement));
  const active = useIsFocused() && appActive;
  const reduced = useReducedMotion();
  const [status, setStatus] = useState<Status>('highlights');
  const [category, setCategory] = useState<Badge['metric'] | 'all'>('all');
  const [filters, setFilters] = useState(false);
  const [latest, setLatest] = useState<{ key: string; id: string }>();
  const [emphasis] = useState(() => new Animated.Value(1));
  const previous = useRef({ key: `${scope}:${fogEpoch}`, ids: new Set(unlockedBadges) });
  const load = useCallback(async () => (await database(scope)).getAllAsync<{ id: string; unlocked_at: number }>(
    'SELECT id,unlocked_at FROM achievements WHERE unlocked_at IS NOT NULL ORDER BY unlocked_at DESC,id LIMIT 3'), [scope]);
  const recent = useAtlasQuery(`${scope}:${fogEpoch}`, load, unlockedBadges.join(','), active && status === 'highlights').data ?? [];
  const traveling = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');

  useEffect(() => {
    const key = `${scope}:${fogEpoch}`;
    const fresh = previous.current.key === key ? unlockedBadges.find((id) => !previous.current.ids.has(id)) : undefined;
    // Si tornem del fons, canviem de base o estem en un vehicle, prenem les fites com a historial.
    previous.current = { key: active && !traveling && !reduced ? key : '', ids: new Set(unlockedBadges) };
    if (!fresh || !active || reduced || traveling || scope !== 'real') return;
    setLatest({ key, id: fresh });
    emphasis.setValue(0);
    const animation = Animated.timing(emphasis, { toValue: 1, duration: motion.emphasis, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [unlockedBadges, scope, fogEpoch, reduced, emphasis, traveling, active]);

  const earned = new Set(unlockedBadges);
  const count = achievements.filter(({ id }) => earned.has(id)).length;
  const labels = { meters: copy.totalDistance, cells: passport.mapCells, countries: t.countriesVisited,
    days: t.explorationDays, trips: t.trips, area: copy.physical, regions: passport.regionPresence, cities: passport.cityPresence,
    activeWeeks: passport.activeWeeks, completedLongest: passport.bestCompleted };
  const categories = Object.entries(labels).map(([value, label]) => ({ value: value as Badge['metric'], label }));
  const latestDates = new Map(recent.filter(({ unlocked_at }) => knownStampDate(unlocked_at)).map(({ id, unlocked_at }) => [id, unlocked_at]));
  const next = new Map<Badge['metric'], Badge>();
  for (const badge of achievements) if (!earned.has(badge.id) && !next.has(badge.metric)) next.set(badge.metric, badge);
  const proximity = (badge: Badge) => achievementProgress(stats[badge.metric], badge.target) ?? -1;
  const nextBadges = [...next.values()].filter((badge) => proximity(badge) >= 0)
    .sort((a, b) => proximity(b) - proximity(a) || a.id.localeCompare(b.id)).slice(0, 5);
  const highlighted = [...recent.flatMap(({ id }) => achievements.filter((badge) => badge.id === id)), ...nextBadges];
  const visible = status === 'highlights' ? highlighted : achievements.filter(({ id, metric }) =>
    (category === 'all' || category === metric) && (status === 'all' || (status === 'earned' ? earned.has(id) : !earned.has(id))));
  if (status === 'remaining') visible.sort((a, b) => proximity(b) - proximity(a) || a.id.localeCompare(b.id));
  const selected = achievements.find(({ id }) => id === detail);
  const target = (badge: Badge) => badge.metric === 'meters' || badge.metric === 'completedLongest'
    ? formatKilometers(badge.target, lang, units) : badge.metric === 'area' ? formatSquareKilometers(badge.target, lang, units) : formatNumber(badge.target, lang);
  const progressFor = (badge: Badge) => earned.has(badge.id) ? 1 : achievementProgress(stats[badge.metric], badge.target);
  const stateFor = (badge: Badge, progress: number | undefined) => earned.has(badge.id) ? t.unlocked
    : progress === 1 ? passport.achievementPending : progress === undefined ? t.unavailableValue : `${t.locked} · ${Math.floor(progress * 100)}%`;
  const selectedProgress = selected && progressFor(selected);
  return (
    <Page title={copy.awards} standalone profile={false} back={() => { if (router.canGoBack()) router.back(); else router.replace('/profile'); }} scroll={false}>
      <FlatList data={visible} keyExtractor={(badge) => badge.id} initialNumToRender={5}
        contentContainerStyle={[foundation.column, styles.content]}
        ListHeaderComponent={(
          <View style={styles.intro}>
            <View style={styles.collection}>
              <Seal icon="badge" earned large />
              <View style={styles.collectionCopy}>
                <Text style={typography.metadata}>{t.badgeCollection}</Text>
                <Text style={styles.count}>{formatNumber(count, lang)} / {achievements.length}</Text>
              </View>
            </View>
            <Panel style={styles.filters}>
              <AtlasProgress label={t.badgesTitle} value={count / achievements.length} />
              <View style={styles.filterRow}>
                <AtlasChoices label={t.badgesTitle} selected={status} onChange={(value) => { setStatus(value); setCategory('all'); }} options={[
                  { value: 'highlights', label: copy.milestones }, { value: 'all', label: copy.allAwards },
                  { value: 'earned', label: t.unlocked }, { value: 'remaining', label: t.badgesRemaining },
                ]} />
                {status !== 'highlights' && <Action compact secondary icon="chevron" label={category === 'all' ? t.badgesCategory : labels[category]}
                  onPress={() => setFilters((value) => !value)} />}
              </View>
              {filters && status !== 'highlights' && <AtlasChoices label={t.badgesCategory} selected={category} onChange={setCategory}
                options={[{ value: 'all', label: t.all }, ...categories]} />}
            </Panel>
          </View>
        )}
        ListEmptyComponent={<EmptyState icon="badge" message={t.noBadgesMatch} />}
        renderItem={({ item: badge, index }) => {
          const unlocked = earned.has(badge.id);
          const progress = progressFor(badge);
          const value = target(badge);
          const title = badge.title[lang];
          const date = latestDates.get(badge.id);
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={[title, labels[badge.metric], value, stateFor(badge, progress)].join(' · ')}
              onPress={() => setDetail(badge.id)} style={({ pressed }) => [styles.entry, index === 0 && styles.first,
                index === visible.length - 1 && styles.last, pressed && foundation.pressed]}>
              <Animated.View style={[styles.sealSpace, active && latest?.key === `${scope}:${fogEpoch}` && badge.id === latest.id && !reduced && !traveling && { opacity: emphasis.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
                transform: [{ scale: emphasis.interpolate({ inputRange: [0, 1], outputRange: [0.89, 1] }) }] }]}>
                <Seal icon={symbols[badge.metric]} earned={unlocked} variant={achievements.indexOf(badge) % 3} />
              </Animated.View>
              <View style={styles.detail}>
                <Text style={typography.subheading}>{title}</Text>
                <Text style={typography.body}>{labels[badge.metric]} · {value}</Text>
                <Text style={[styles.state, unlocked && styles.earnedLabel]}>{stateFor(badge, progress)}</Text>
                {date !== undefined && <Text style={typography.small}>{formatDate(date, lang)}</Text>}
                {!unlocked && progress !== undefined && progress < 1 && <AtlasProgress value={progress} label={title} />}
              </View>
              <FieldIcon name="chevron" color={palette.muted} />
            </Pressable>
          );
        }} />
      {selected && <Overlay title={selected.title[lang]} closeLabel={t.close} onClose={() => setDetail(undefined)} sheet>
        <Seal icon={symbols[selected.metric]} earned={earned.has(selected.id)} large />
        <Type>{labels[selected.metric]} · {target(selected)}</Type>
        <StatusBadge label={stateFor(selected, selectedProgress)} tone={earned.has(selected.id) ? 'success' : 'info'} />
        {selectedProgress !== undefined && <Progress label={selected.title[lang]} value={selectedProgress} />}
      </Overlay>}
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: space.xxl },
  intro: { gap: space.md, paddingBottom: space.md },
  collection: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.xs },
  collectionCopy: { flexShrink: 1, gap: space.xs },
  count: { ...typography.metric, color: palette.cream, fontSize: 37, lineHeight: 43 },
  filters: { padding: space.md },
  filterRow: { gap: space.sm, alignItems: 'flex-start' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, backgroundColor: palette.panel,
    borderColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  first: { borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel },
  last: { borderBottomLeftRadius: radius.panel, borderBottomRightRadius: radius.panel },
  sealSpace: { paddingBottom: space.xs },
  seal: { borderColor: palette.border, borderWidth: 1, backgroundColor: palette.background,
    alignItems: 'center', justifyContent: 'center' },
  sealEarned: { borderColor: palette.gold, backgroundColor: palette.leather, borderWidth: 2 },
  sealInset: { position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
  sealInsetEarned: { borderColor: palette.gold },
  sealGrooves: { borderStyle: 'dashed', borderWidth: 1 },
  clasp: { position: 'absolute', bottom: -3, right: -2, borderColor: palette.border, borderWidth: 1, backgroundColor: palette.panel,
    width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  claspEarned: { backgroundColor: palette.gold },
  detail: { flex: 1, gap: space.xs },
  state: { ...typography.small, fontWeight: '700' },
  earnedLabel: { color: palette.moss },
});
