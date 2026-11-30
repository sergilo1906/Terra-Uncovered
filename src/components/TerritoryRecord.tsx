// Una mateixa fitxa serveix al mapa i al quadern. Els objectius i la petjada es mostren per separat.
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { experience } from '../i18n/experience';
import { mapViewWords } from '../i18n/mapView';
import { unlockWords } from '../i18n/unlocks';
import { CountryPlate } from '../maps/CountryPlate';
import { atlasCoverage } from '../maps/unlockGeometry';
import { type TerritoryProgress } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatArea, formatDate, formatKilometers, formatNumber } from '../utils/format';
import { AtlasStamp, EntryRow, Ledger, ReadState } from './Editorial';
import { TerritoryObjectives } from './TerritoryObjectives';
import { palette, space, typography } from './theme';
import { Action } from './ui';

export function TerritoryRecord({ record: data, parentName, full = false, selectZone }: {
  record: TerritoryProgress; parentName?: string; full?: boolean; selectZone?: (id: string) => void;
}) {
  const { t, lang, units, scope, fogEpoch } = useAtlasSession();
  const words = experience[lang];
  const rules = unlockWords[lang];
  const mapWords = mapViewWords[lang];
  const router = useRouter();
  const { entry, saved, inherited } = data;
  const nation = entry.kind === 'country';
  const [requested, setRequested] = useState(false);
  const loadArea = useCallback((current: () => boolean) => requested ? atlasCoverage(entry.id, scope, current).then((area) => area ?? null) : Promise.resolve(undefined),
    [requested, entry.id, scope]);
  const area = useAtlasQuery(`${entry.id}:${scope}:${fogEpoch}`, loadArea);
  const method = saved && rules[saved.method];
  const title = entry[lang];
  const kind = rules.type[entry.kind as keyof typeof rules.type] ?? rules.title;
  const status = saved ? words.unlocked : inherited ? `${words.inherited} ${lang === 'es' ? inherited.name_es : inherited.name_en}`
    : data.state === 'exploring' ? rules.explore : rules.unknown;
  return <View style={styles.record}>
    <View style={styles.heading}>
      {saved && <AtlasStamp tone={nation ? 'country' : 'region'} size={54} />}
      <View style={styles.copy}>
        <Text style={typography.eyebrow}>{[kind, parentName].filter(Boolean).join(' · ')}</Text>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={typography.label}>{status}</Text>
      </View>
    </View>
    {saved && <Text style={typography.body}>{method} · {formatDate(saved.unlocked_at, lang)}</Text>}
    <Ledger items={[
      { label: words.newDistance, value: formatKilometers(data.mm / 1_000, lang, units) },
      ...(nation && data.totalZones ? [{ label: words.zones, value: `${formatNumber(data.ownZones, lang)} / ${formatNumber(data.totalZones, lang)}` }] : []),
      ...((saved || inherited) && entry.area > 0 ? [{ label: words.revealed, value: formatArea(entry.area * 1_000_000, lang, units) }] : []),
      ...(typeof area.data === 'number' ? [{ label: words.physical, value: formatArea(area.data, lang, units) }] : []),
    ]} />
    {requested && area.data == null && (area.data === null ? <Text style={typography.small}>{mapWords.noMeasure}</Text>
      : <ReadState dark={false} loading={rules.loading} failed={area.failed ? mapWords.noMeasure : undefined}
        retry={{ label: t.retry, onPress: area.refresh }} />)}
    {!requested && <Action secondary compact label={mapWords.measure} icon="trail" onPress={() => setRequested(true)} />}
    {full && nation && <View style={styles.record}>
      <Text accessibilityRole="header" style={typography.subheading}>{words.zoneMap}</Text>
      <CountryPlate country={data} />
      {data.zones.map((zone) => <EntryRow key={zone.id} title={zone[lang]}
        end={data.completedZoneIds.includes(zone.id) ? words.ownProgress : saved ? mapWords.awarded : words.pending}
        onPress={selectZone && (() => selectZone(zone.id))} />)}
    </View>}
    <TerritoryObjectives data={data} lang={lang} units={units} brief={!!saved && !full} />
    {!data.catalogReady && <View style={styles.record}>
      <Text style={typography.body}>{words.detailMissing}</Text>
      {full && <Action compact secondary label={words.download} onPress={() =>
        router.push({ pathname: '/settings', params: { section: 'catalogs', country: entry.country } })} />}
    </View>}
    {data.landmarks.length > 0 && <View style={styles.record}>
      <Text accessibilityRole="header" style={typography.subheading}>{words.confirmedPlaces}</Text>
      {full ? data.landmarks.map((place) => <EntryRow key={place.id} title={place[lang]} detail={words.landmarkVisited}
        onPress={() => router.push({ pathname: '/places', params: { placeId: place.id, country: place.country } })} />)
        : <Text style={typography.body}>{data.landmarks.map((place) => place[lang]).join(', ')}</Text>}
    </View>}
    {full && !nation && data.targets.some((place) => !data.landmarks.some(({ id }) => id === place.id)) && <View style={styles.record}>
      <Text accessibilityRole="header" style={typography.subheading}>{words.pendingPlaces}</Text>
      {data.targets.filter((place) => !data.landmarks.some(({ id }) => id === place.id)).slice(0, 12).map((place) =>
        <EntryRow key={place.id} title={place[lang]} detail={words.objective}
          onPress={() => router.push({ pathname: '/places', params: { placeId: place.id, country: place.country } })} />)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  record: { gap: space.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  copy: { flex: 1, gap: space.xs },
  title: { ...typography.title, fontSize: 31, lineHeight: 37 },
});
