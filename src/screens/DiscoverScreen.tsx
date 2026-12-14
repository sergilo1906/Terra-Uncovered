// L'atles suggereix llocs acreditables i ofereix una cerca local que no inicia cap expedició.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { AtlasProgress } from '../components/AtlasFields';
import { Field } from '../components/v2/Primitives';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { FieldIcon } from '../components/FieldIcon';
import { nextObjective } from '../components/TerritoryObjectives';
import { foundation, palette, space, typography } from '../components/theme';
import { Action, EmptyState, openLocationSettings, Page, Panel } from '../components/ui';
import { discoveryWords, markerLabels } from '../i18n/discovery';
import { experience } from '../i18n/experience';
import { landmarkWords } from '../i18n/landmarks';
import { unlockWords } from '../i18n/unlocks';
import { isVisitableLandmark, type LandmarkRow } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { atlasCoordinates, discoverNearby, landmarkPosition, searchAtlas, type TerritoryProgress } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { useProgressDate } from '../services/useProgressDate';
import { useDiscoveryLocation } from '../services/useDiscoveryLocation';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { catalogName } from '../utils/catalogNames';
import { formatDistance } from '../utils/format';
import { distanceMeters } from '../utils/geo';
import { PersonalGoals } from './PersonalGoals';

export function DiscoverScreen() {
  const { lang, t, scope, fogEpoch, units } = useAtlasSession();
  const words = experience[lang];
  const placeWords = landmarkWords[lang];
  const territoryWords = unlockWords[lang];
  const copy = discoveryWords[lang];
  const router = useRouter();
  const { visible, position, finding, locate, issue } = useDiscoveryLocation();
  const awards = useUnlockRevision(scope, true);
  const visits = useLandmarkRevision();
  const [term, setTerm] = useState('');
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [stableTerm, setStableTerm] = useState('');
  const normalized = catalogName(term);
  const searching = normalized.length >= 2;
  const goalsVisible = visible && goalsOpen && !searching;
  const now = useProgressDate(goalsVisible);
  const load = useCallback((current: () => boolean) => discoverNearby(scope, position, current), [position, scope]);
  const suggestions = useAtlasQuery(`${scope}:${fogEpoch}:${position ? `${position.latitude.toFixed(3)},${position.longitude.toFixed(3)}` : ''}`,
    load, `${awards}:${visits}`, visible && !searching);
  useEffect(() => {
    const timer = setTimeout(() => setStableTerm(normalized), 250);
    return () => clearTimeout(timer);
  }, [normalized]);
  const loadSearch = useCallback((current: () => boolean) => searchAtlas(stableTerm, scope, current), [stableTerm, scope]);
  const search = useAtlasQuery(`${scope}:${fogEpoch}:${stableTerm}`, loadSearch, undefined, visible && searching && stableTerm === normalized);
  const list = suggestions.data;
  const results = stableTerm === normalized ? search.data : undefined;
  const catalogs = (country?: string) => router.push({ pathname: '/settings', params: { section: 'catalogs', country } });

  function landmarkRow(place: LandmarkRow, distance = false) {
    const category = placeWords.categories[place.category];
    const relative = distance && position ? formatDistance(distanceMeters(position, landmarkPosition(place)), lang, units) : '';
    const owner = results?.countryNames.get(place.country)?.[lang];
    const detail = [place.icon === 'capital' ? placeWords.capital : category, owner,
      isVisitableLandmark(place) ? placeWords.pending : placeWords.info,
      relative ? `${relative} ${words.straightLine}` : ''].filter(Boolean).join(' · ');
    return <EntryRow key={place.id} title={place[lang]} detail={detail} icon={<Image source={landmarkIcons[place.icon]}
      style={styles.emblem} accessible={false} />}
      onPress={() => router.push({ pathname: '/places', params: { placeId: place.id, country: place.country } })} />;
  }

  function territoryGoals(title: string, rows: TerritoryProgress[], feature = false) {
    const first = feature ? rows[0] : undefined;
    const open = (id: string) => router.push({ pathname: '/territories', params: { id } });
    const following = first ? rows.slice(1) : rows;
    return rows.length > 0 && <View style={styles.chapter}><SectionHeading title={title} />
      {first && <Panel textured>
        <Text accessibilityRole="header" style={typography.title}>{first.entry[lang]}</Text>
        <Text style={typography.body}>{nextObjective(first, lang, units)}</Text>
        <AtlasProgress value={first.percent / 100} label={copy.own} />
        <Action label={copy.details} icon="territory" compact secondary onPress={() => open(first.entry.id)} />
      </Panel>}
      {!!following.length && <Panel style={styles.rows}>{following.map((entry) => <EntryRow key={entry.entry.id}
        title={entry.entry[lang]} detail={nextObjective(entry, lang, units)} end={`${entry.percent} %`}
        icon={<FieldIcon name="territory" color={palette.rust} />}
        onPress={() => open(entry.entry.id)} />)}</Panel>}
    </View>;
  }

  return <Page title={words.discover} navigationHeader profile={false}
    context={<Field label={words.search} search value={term} onChangeText={setTerm} maxLength={80} returnKeyType="search"
      autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />}>
    {term.trim() && !searching ? <Text style={typography.bodyLight}>{copy.shortSearch}</Text> : null}
    {searching ? <>
      {!results && <ReadState loading={words.searchWaiting} failed={stableTerm === normalized && search.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: search.refresh }} />}
      {results && <>
        {results.needsDetail && <Panel><Text style={typography.body}>{words.detailMissing}</Text>
          <Action label={words.download} compact secondary onPress={() => catalogs(results.detailCountry)} /></Panel>}
        {!!results.territories.length && <View style={styles.chapter}><SectionHeading title={words.territories} />
          <Panel style={styles.rows}>{results.territories.map((place) => <EntryRow key={place.id}
            title={place[lang]} detail={[territoryWords.type[place.kind as keyof typeof territoryWords.type] ?? copy.territory,
              place.kind !== 'country' && results.countryNames.get(place.country)?.[lang]].filter(Boolean).join(' · ')}
            onPress={() => router.push({ pathname: '/territories', params: { id: place.id } })}
            icon={<FieldIcon name={place.kind === 'country' ? 'globe' : 'territory'} color={palette.rust} size={19} />} />)}</Panel>
        </View>}
        {([['references', results.places.filter(({ category }) => category === 'city')],
          ['places', results.places.filter(({ category }) => category !== 'city')]] as const).map(([key, rows]) =>
          rows.length > 0 && <View key={key} style={styles.chapter}><SectionHeading title={words[key]} />
            <Panel style={styles.rows}>{rows.map((place) => landmarkRow(place))}</Panel></View>)}
        {!!results.markers.length && <View style={styles.chapter}><SectionHeading title={words.personalPins} />
          <Panel style={styles.rows}>{results.markers.map((pin) => <EntryRow key={pin.id} title={pin.name} detail={t[markerLabels[pin.category]]}
            icon={<FieldIcon name="pin" size={19} color={palette.rust} />}
            onPress={() => router.navigate({ pathname: '/explore', params: {
              ...atlasCoordinates(pin.latitude, pin.longitude), markerId: String(pin.id),
            } })} />)}</Panel>
        </View>}
        {!results.territories.length && !results.places.length && !results.markers.length &&
          <EmptyState title={words.noResults} message={copy.catalogCoverage} action={{ label: words.territories, onPress: () => router.push('/territories') }} />}
      </>}
    </> : <>
      <View style={styles.chapter}>
        {position && list?.nation && <SectionHeading title={list.region?.[lang] ?? list.nation[lang]}
          detail={scope === 'simulation' ? copy.simulationPosition : copy.inside} />}
        {!list ? <ReadState loading={t.loadingRecords} failed={suggestions.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: suggestions.refresh }} /> : !position && <Panel><Text style={typography.body}>{words.nearWithoutPosition}</Text>
          {scope === 'real' && <Action label={finding ? t.locating : words.yourLocation} icon="gps" secondary compact disabled={finding} onPress={() => { void locate(); }} />}
          {issue && <Text accessibilityRole="alert" style={typography.body}>{t[issue]}</Text>}
          {(issue === 'foregroundDenied' || issue === 'gpsDisabled') && <Action label={t.systemSettings} secondary compact
            onPress={() => openLocationSettings(issue === 'gpsDisabled')} />}
        </Panel>}
        {list?.missing && <Panel><Text style={typography.body}>{words.detailMissing}</Text>
          <Action label={words.download} compact secondary onPress={() => catalogs(list.nation?.country)} /></Panel>}
      </View>
      {list && territoryGoals(words.nextTerritory, list.recommendations, true)}
      <View style={styles.chapter}>
        <Action label={words.optionalGoals} icon="chevron" secondary compact onPress={() => setGoalsOpen((open) => !open)} />
        {goalsOpen && <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} visible={goalsVisible} />}
      </View>
      {list && position && <View style={styles.chapter}><SectionHeading title={words.near} detail={copy.nearbyOnly} />
        {list.near.length ? <Panel style={styles.rows}>{list.near.map((place) => landmarkRow(place, true))}</Panel>
          : <Text style={typography.bodyLight}>{placeWords.noPlaces}</Text>}</View>}
      {!!list?.regional.length && <View style={styles.chapter}><SectionHeading title={words.withinRegion} />
        <Panel style={styles.rows}>{list.regional.map((place) => landmarkRow(place, true))}</Panel></View>}
      {!!list?.references.length && <View style={styles.chapter}><SectionHeading title={words.references} />
        <Panel style={styles.rows}>{list.references.map((place) => landmarkRow(place, true))}</Panel></View>}
      {list && territoryGoals(copy.lastTrips, list.unfinished)}
      <View style={styles.chapter}><SectionHeading title={words.destinations} detail={words.destinationsHint} />
        <View style={foundation.actions}>
          <Action label={words.territories} icon="territory" variant="quiet" compact onPress={() => router.push('/territories')} />
          <Action label={words.places} icon="pin" variant="quiet" compact onPress={() => router.push('/places')} />
        </View>
      </View>
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  chapter: { gap: space.sm },
  rows: { paddingVertical: space.xs, gap: 0 },
  emblem: { width: 31, height: 31, resizeMode: 'contain' },
});
