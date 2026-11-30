// Ordena les fites en un full de segells i emfatitza les que s'acaben d'obtenir.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, FlatList, StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress } from '../components/AtlasFields';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { AtlasStamp, EntryRow } from '../components/Editorial';
import { foundation, motion, palette, radius, space, typography } from '../components/theme';
import { Action, EmptyState, Page, Panel, PaperGrain } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { fieldTrips } from '../i18n/passport';
import { experience } from '../i18n/experience';
import { passportLedger, type StampKind } from '../database/discoveryLedger';
import { achievements } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatArea, formatKilometers, formatNumber } from '../utils/format';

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
  const words = fieldTrips[lang];
  const copy = experience[lang];
  const router = useRouter();
  const reduced = useReducedMotion();
  const [status, setStatus] = useState<Status>('highlights');
  const [category, setCategory] = useState<Badge['metric'] | 'all'>('all');
  const [filters, setFilters] = useState(false);
  const [latest, setLatest] = useState<string>();
  const [emphasis] = useState(() => new Animated.Value(1));
  const previous = useRef({ key: `${scope}:${fogEpoch}`, ids: new Set(unlockedBadges) });
  const load = useCallback(() => passportLedger(scope), [scope]);
  const stamps = useAtlasQuery(`${scope}:${fogEpoch}:${appActive}`, load).data ?? [];
  const traveling = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');

  useEffect(() => {
    const key = `${scope}:${fogEpoch}`;
    const fresh = previous.current.key === key ? unlockedBadges.find((id) => !previous.current.ids.has(id)) : undefined;
    previous.current = { key, ids: new Set(unlockedBadges) };
    if (!fresh || reduced || traveling) return;
    setLatest(fresh);
    emphasis.setValue(0);
    const animation = Animated.timing(emphasis, { toValue: 1, duration: motion.emphasis, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [unlockedBadges, scope, fogEpoch, reduced, emphasis, traveling]);

  const earned = new Set(unlockedBadges);
  const count = achievements.filter(({ id }) => earned.has(id)).length;
  const labels = { meters: t.distance, cells: t.cells, countries: t.countriesVisited,
    days: t.explorationDays, trips: t.trips, area: t.area, regions: words.regions, cities: t.citiesVisited,
    activeWeeks: words.activeWeeks, completedLongest: words.longestTrip };
  const categories = Object.entries(labels).map(([value, label]) => ({ value: value as Badge['metric'], label }));
  const highlighted = new Set(['countries', 'regions', 'cities', 'completedLongest', 'area', 'trips']);
  const shortlist = new Map<string, number>();
  for (const badge of achievements) if (highlighted.has(badge.metric)) {
    shortlist.set(badge.metric, Math.min(shortlist.get(badge.metric) ?? Infinity, badge.target));
  }
  const visible = achievements.filter(({ id, metric, target }) => (category === 'all' || category === metric)
    && (status === 'all' || (status === 'highlights' ? shortlist.get(metric) === target
      : status === 'earned' ? earned.has(id) : !earned.has(id))));
  const moments = (['countryVisit', 'regionAward', 'capital', 'landmark'] as StampKind[]).flatMap((kind) => {
    const first = stamps.filter((stamp) => stamp.kind === kind).reduce<typeof stamps[number] | undefined>(
      (old, stamp) => !old || stamp.when < old.when ? stamp : old, undefined);
    return first ? [first] : [];
  });
  return (
    <Page title={copy.awards} standalone profile={false} back={() => { if (router.canGoBack()) router.back(); else router.replace('/progress'); }} scroll={false}>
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
              {!!moments.length && status === 'highlights' && moments.map((stamp) => <EntryRow key={stamp.key} title={stamp[lang]}
                detail={stamp.kind === 'countryVisit' ? copy.entered : stamp.kind === 'regionAward' ? copy.regionWon :
                  stamp.kind === 'capital' ? copy.capitalVisited : copy.landmarkVisited}
                icon={<AtlasStamp tone={stamp.kind === 'countryVisit' ? 'country' : stamp.kind === 'regionAward' ? 'region'
                  : stamp.kind === 'capital' ? 'capital' : 'landmark'} size={36} />}
                onPress={() => router.navigate('/passport')} />)}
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
          const progress = unlocked ? 1 : Math.min(1, stats[badge.metric] / badge.target);
          const value = badge.metric === 'meters' || badge.metric === 'completedLongest'
            ? formatKilometers(badge.target, lang, units) : badge.metric === 'area' ? formatArea(badge.target, lang, units) : formatNumber(badge.target, lang);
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
                <Text style={typography.body}>{labels[badge.metric]} · {value}</Text>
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
