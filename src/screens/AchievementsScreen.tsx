// Mostra les fites i permet filtrar-les per estat i categoria.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AtlasChoices, AtlasProgress } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Page, Panel } from '../components/ui';
import { achievements } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { formatKilometers, formatNumber, formatSquareKilometers } from '../utils/format';

type Badge = typeof achievements[number];
type Status = 'all' | 'earned' | 'remaining';

export function AchievementsScreen() {
  const { t, lang, stats, unlockedBadges } = useExploration();
  const [status, setStatus] = useState<Status>('all');
  const [category, setCategory] = useState<Badge['metric'] | 'all'>('all');
  const earned = new Set(unlockedBadges);
  const count = achievements.filter(({ id }) => earned.has(id)).length;
  const labels = { meters: t.distance, cells: t.cells, countries: t.countriesVisited,
    days: t.explorationDays, trips: t.trips, area: t.area };
  const categories = Object.entries(labels).map(([value, label]) => ({ value: value as Badge['metric'], label }));
  const visible = achievements.filter(({ id, metric }) => (category === 'all' || category === metric)
    && (status === 'all' || (status === 'earned' ? earned.has(id) : !earned.has(id))));
  return (
    <Page title={t.badgesTitle}>
      <Panel>
        <Text style={typography.subheading}>{formatNumber(count, lang)} / {achievements.length} · {t.unlocked}</Text>
        <AtlasProgress label={t.badgesTitle} value={count / achievements.length} />
        <AtlasChoices label={t.badgesTitle} selected={status} onChange={setStatus} options={[
          { value: 'all', label: t.all }, { value: 'earned', label: t.unlocked }, { value: 'remaining', label: t.badgesRemaining },
        ]} />
        <AtlasChoices label={t.badgesCategory} selected={category} onChange={setCategory}
          options={[{ value: 'all', label: t.all }, ...categories]} />
      </Panel>
      {!visible.length && <Panel><Text style={typography.body}>{t.noBadgesMatch}</Text></Panel>}
      {visible.map((badge) => {
        const unlocked = earned.has(badge.id);
        const progress = unlocked ? 1 : Math.min(1, stats[badge.metric] / badge.target);
        const format = badge.metric === 'meters' ? formatKilometers : badge.metric === 'area' ? formatSquareKilometers : formatNumber;
        const title = badge.title[lang];
        return (
          <Panel key={badge.id}>
            <View style={styles.row}>
              <View style={[styles.medallion, unlocked && styles.earned]}>
                <Text accessible={false} style={[styles.symbol, unlocked && styles.earnedSymbol]}>{badge.symbol}</Text>
              </View>
              <View style={styles.detail}>
                <Text style={typography.subheading}>{title}</Text>
                <Text style={typography.body}>{labels[badge.metric]} · {format(badge.target, lang)}</Text>
                <Text style={styles.state}>{unlocked ? t.unlocked : t.locked + ' · ' + Math.floor(progress * 100) + '%'}</Text>
              </View>
            </View>
            <AtlasProgress value={progress} label={title} />
          </Panel>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  medallion: { width: 48, height: 48, borderRadius: 24, backgroundColor: palette.background,
    borderColor: palette.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  earned: { backgroundColor: palette.gold, borderColor: palette.gold },
  symbol: { color: palette.muted, fontSize: 25 },
  earnedSymbol: { color: palette.coal },
  detail: { flex: 1, gap: 3 },
  state: { color: palette.moss, fontSize: 12, fontWeight: '700' },
});
