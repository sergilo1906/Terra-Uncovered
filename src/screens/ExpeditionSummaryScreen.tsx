// El resum fa servir la ruta registrada, el progrés físic i els premis de l'expedició.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { AtlasStamp, EntryRow, Ledger, ReadState, SectionHeading } from '../components/Editorial';
import { ExpeditionFinds } from '../components/ExpeditionFinds';
import { foundation, typography } from '../components/theme';
import { Action, BrandSignature, EmptyState, Page, Panel } from '../components/ui';
import { getTripRewards, listTripPreview } from '../database/atlasRepository';
import { expeditionDiscoveries } from '../database/discoveryLedger';
import { getFinishedTrip } from '../database/explorationRepository';
import { experience } from '../i18n/experience';
import { fieldTrips } from '../i18n/passport';
import { JourneyMap } from '../maps/JourneyMap';
import { achievements, experienceForArea } from '../services/achievements';
import { useAtlasSession } from '../services/ExplorationProvider';
import { shareExpeditionImage } from '../services/shareAtlas';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatArea, formatDate, formatDuration, formatKilometers, formatNumber } from '../utils/format';
import { routeRecordId } from '../utils/routeParams';

export function ExpeditionSummaryScreen() {
  const router = useRouter();
  const { id: param } = useLocalSearchParams<{ id: string }>();
  const id = routeRecordId(param);
  const { scope, lang, t, units, fogEpoch } = useAtlasSession();
  const words = fieldTrips[lang];
  const copy = experience[lang];
  const [sharing, setSharing] = useState(false);
  const load = useCallback(async () => {
    const trip = id === undefined ? null : await getFinishedTrip(id, scope);
    if (!trip || trip.endedAt === null) return null;
    const closed = { ...trip, endedAt: trip.endedAt };
    const [points, rewards, finds] = await Promise.all([
      listTripPreview(trip.id, scope, 768), getTripRewards(closed, scope), expeditionDiscoveries(scope, closed),
    ]);
    return { trip: closed, points, rewards, finds };
  }, [id, scope]);
  const query = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load);
  const record = query.data;
  const trip = record?.trip;
  const title = trip?.title || (trip?.automatic ? copy.automaticTrip : t.untitledTrip);
  const badges = record ? achievements.filter((badge) => record.rewards.badges.includes(badge.id)) : [];
  function share() {
    if (!record?.points.length) return;
    Alert.alert(copy.detailedShare, copy.detailedShareHelp, [{ text: t.cancel, style: 'cancel' }, {
      text: t.continue, onPress: () => {
        setSharing(true);
        void shareExpeditionImage(record.points, title).catch(() => Alert.alert(words.shareError)).finally(() => setSharing(false));
      },
    }]);
  }
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/progress'); };
  return <Page title={words.expeditionSummary} subtitle={trip && formatDate(trip.startedAt, lang)} standalone profile={false} back={back}>
    {!trip || !record ? record === null ? <EmptyState icon="journal" message={words.expeditionUnavailable} />
      : <ReadState loading={t.loadingRecords} failed={query.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: query.refresh }} /> : <>
      <Panel textured>
        <BrandSignature onPaper />
        <Text accessibilityRole="header" style={typography.title}>{title}</Text>
        <Ledger items={[
          { label: copy.totalDistance, value: formatKilometers(trip.meters, lang, units) },
          ...(record.finds.newMeters === undefined ? [] : [{ label: copy.newDistance, value: formatKilometers(record.finds.newMeters, lang, units) }]),
          { label: t.durationShort, value: formatDuration(trip.endedAt - trip.startedAt, lang) },
          ...(trip.newCells && !trip.areaCells ? [] : [{ label: t.territoryShort, value: formatArea(trip.newArea, lang, units) },
            { label: 'XP', value: formatNumber(experienceForArea(record.rewards.area) - experienceForArea(record.rewards.area - trip.newArea), lang) }]),
        ]} />
        {!!trip.notes && <Text style={typography.body}>{trip.notes}</Text>}
        {trip.durationMs > 0 && <Text style={typography.small}>{t.explorationTime} · {formatDuration(trip.durationMs, lang)}</Text>}
      </Panel>
      {record.points.length ? <JourneyMap points={record.points} /> : <EmptyState icon="trail" message={t.noRoute} />}
      <ExpeditionFinds discoveries={record.finds} />
      {!!badges.length && <>
        <SectionHeading title={words.unlockedThisTrip} />
        <Panel>{badges.map((badge) => <EntryRow key={badge.id} title={badge.title[lang]}
          icon={<AtlasStamp tone="region" size={37} />} />)}</Panel>
      </>}
      <View style={foundation.actions}>
        <Action icon="journal" label={copy.notes} onPress={() => router.dismissTo({ pathname: '/journal', params: { openTrip: String(trip.id) } })} />
        {!!record.points.length && <Action icon="map" label={words.shareMap} secondary disabled={sharing} onPress={share} />}
      </View>
    </>}
  </Page>;
}
