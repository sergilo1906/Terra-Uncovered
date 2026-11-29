// Resumeix l'expedició acabada amb el recorregut i les fites que s'hi van registrar.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { FieldIcon } from '../components/FieldIcon';
import { foundation, palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { getTripRewards, listTripPreview } from '../database/atlasRepository';
import { getFinishedTrip } from '../database/explorationRepository';
import { fieldTrips } from '../i18n/passport';
import { JourneyMap } from '../maps/JourneyMap';
import { achievements, experienceForArea } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatArea, formatDuration, formatKilometers, formatNumber } from '../utils/format';

export function ExpeditionSummaryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { scope, lang, t, fogEpoch } = useExploration();
  const words = fieldTrips[lang];
  const load = useCallback(async () => {
    const trip = Number.isSafeInteger(Number(id)) ? await getFinishedTrip(Number(id), scope) : null;
    if (!trip || trip.endedAt === null) return null;
    const [points, rewards] = await Promise.all([
      listTripPreview(trip.id, scope),
      getTripRewards({ ...trip, endedAt: trip.endedAt }, scope),
    ]);
    return { trip, points, rewards };
  }, [id, scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load);
  const trip = data?.trip;
  const rewards = data?.rewards;
  const badges = rewards ? achievements.filter((badge) => rewards.badges.includes(badge.id)) : [];
  return (
    <Page title={words.expeditionSummary} standalone profile={false} back={() => router.back()}>
      {!trip ? <Panel>
        <Text style={typography.body}>{failed ? t.databaseError : data === null ? words.expeditionUnavailable : t.loadingRecords}</Text>
        {failed && <Action label={t.retry} compact secondary onPress={refresh} />}
      </Panel> : <>
        <Panel>
          <Text style={typography.title}>{trip.title || t.untitledTrip}</Text>
          <View style={foundation.actions}>
            {[[t.distance, formatKilometers(trip.meters, lang)],
              [t.durationShort, formatDuration((trip.endedAt ?? trip.startedAt) - trip.startedAt, lang)],
              [t.territoryShort, trip.newCells && !trip.areaCells ? '—' : formatArea(trip.newArea, lang)],
              ['XP', rewards && !(trip.newCells && !trip.areaCells) ? formatNumber(
                experienceForArea(rewards.area) - experienceForArea(rewards.area - trip.newArea), lang) : '—'],
            ].map(([label, value]) => <View key={label}>
              <Text style={typography.small}>{label}</Text><Text style={typography.subheading}>{value}</Text>
            </View>)}
          </View>
          {trip.durationMs > 0 && <Text style={typography.small}>
            {t.explorationTime} · {formatDuration(trip.durationMs, lang)}
          </Text>}
        </Panel>
        {data?.points.length ? <JourneyMap points={data.points} /> : <Panel>
          <Text style={typography.body}>{failed ? t.databaseError : data ? t.noRoute : t.loadingRecords}</Text>
          {failed && <Action label={t.retry} onPress={refresh} />}
        </Panel>}
        <Panel>
          <Text style={typography.eyebrow}>{words.unlockedThisTrip}</Text>
          {badges.map((badge) => <View style={foundation.actions} key={badge.id}>
            <FieldIcon name="badge" color={palette.rust} /><Text style={typography.subheading}>{badge.title[lang]}</Text>
          </View>)}
          {data && !badges.length && <Text style={typography.body}>{words.noNewBadges}</Text>}
        </Panel>
      </>}
      <Action icon="journal" label={t.journalTitle} onPress={() => router.dismissTo('/journal')} />
    </Page>
  );
}
