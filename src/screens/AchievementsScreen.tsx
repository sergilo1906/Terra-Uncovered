// Ordena les fites en un full de segells i emfatitza les que s'acaben d'obtenir.
import { useEffect, useRef, useState } from 'react';
import { Animated, FlatList, StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress } from '../components/AtlasFields';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { foundation, motion, palette, radius, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel, PaperGrain } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { fieldTrips } from '../i18n/passport';
import { achievements } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { formatArea, formatKilometers, formatNumber } from '../utils/format';

type Badge = typeof achievements[number];
type Status = 'all' | 'earned' | 'remaining';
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
  const { t, lang, stats, unlockedBadges, scope, fogEpoch } = useExploration();
  const words = fieldTrips[lang];
  const reduced = useReducedMotion();
  const [status, setStatus] = useState<Status>('all');
  const [category, setCategory] = useState<Badge['metric'] | 'all'>('all');
  const [filters, setFilters] = useState(false);
  const [latest, setLatest] = useState<string>();
  const [emphasis] = useState(() => new Animated.Value(1));
  const previous = useRef({ key: `${scope}:${fogEpoch}`, ids: new Set(unlockedBadges) });

  useEffect(() => {
    const key = `${scope}:${fogEpoch}`;
    const fresh = previous.current.key === key ? unlockedBadges.find((id) => !previous.current.ids.has(id)) : undefined;
    previous.current = { key, ids: new Set(unlockedBadges) };
    if (!fresh || reduced) return;
    setLatest(fresh);
    emphasis.setValue(0);
    const animation = Animated.timing(emphasis, { toValue: 1, duration: motion.emphasis, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [unlockedBadges, scope, fogEpoch, reduced, emphasis]);

  const earned = new Set(unlockedBadges);
  const count = achievements.filter(({ id }) => earned.has(id)).length;
  const labels = { meters: t.distance, cells: t.cells, countries: t.countriesVisited,
    days: t.explorationDays, trips: t.trips, area: t.area, regions: words.regions, cities: t.citiesVisited,
    activeWeeks: words.activeWeeks, completedLongest: words.longestTrip };
  const categories = Object.entries(labels).map(([value, label]) => ({ value: value as Badge['metric'], label }));
  const visible = achievements.filter(({ id, metric }) => (category === 'all' || category === metric)
    && (status === 'all' || (status === 'earned' ? earned.has(id) : !earned.has(id))));
  return (
    <Page title={t.badgesTitle} scroll={false}>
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
                <AtlasChoices label={t.badgesTitle} selected={status} onChange={setStatus} options={[
                  { value: 'all', label: t.all }, { value: 'earned', label: t.unlocked }, { value: 'remaining', label: t.badgesRemaining },
                ]} />
                <Action compact secondary icon="chevron" label={category === 'all' ? t.badgesCategory : labels[category]}
                  onPress={() => setFilters((value) => !value)} />
              </View>
              {filters && <AtlasChoices label={t.badgesCategory} selected={category} onChange={setCategory}
                options={[{ value: 'all', label: t.all }, ...categories]} />}
            </Panel>
          </View>
        )}
        ListEmptyComponent={<EmptyState icon="badge" message={t.noBadgesMatch} />}
        renderItem={({ item: badge, index }) => {
          const unlocked = earned.has(badge.id);
          const progress = unlocked ? 1 : Math.min(1, stats[badge.metric] / badge.target);
          const format = badge.metric === 'meters' || badge.metric === 'completedLongest'
            ? formatKilometers : badge.metric === 'area' ? formatArea : formatNumber;
          const title = badge.title[lang];
          return (
            <View style={[styles.entry, index === 0 && styles.first, index === visible.length - 1 && styles.last]}>
              <PaperGrain />
              <Animated.View style={[styles.sealSpace, badge.id === latest && !reduced && { opacity: emphasis.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
                transform: [{ scale: emphasis.interpolate({ inputRange: [0, 1], outputRange: [0.89, 1] }) }] }]}>
                <Seal icon={symbols[badge.metric]} earned={unlocked} variant={achievements.indexOf(badge) % 3} />
              </Animated.View>
              <View style={styles.detail}>
                <Text style={typography.subheading}>{title}</Text>
                <Text style={typography.body}>{labels[badge.metric]} · {format(badge.target, lang)}</Text>
                <Text style={[styles.state, unlocked && styles.earnedLabel]}>{unlocked ? t.unlocked
                  : `${t.locked} · ${Math.floor(progress * 100)}%`}</Text>
                {!unlocked && <AtlasProgress value={progress} label={title} />}
              </View>
            </View>
          );
        }} />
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
