// L'atles suggereix llocs acreditables i ofereix una cerca local que no inicia cap expedició.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { StateBlock } from '../components/v2/Surfaces';
import { Card, Field, Progress, Type } from '../components/v2/Primitives';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { FieldIcon } from '../components/FieldIcon';
import { nextObjective } from '../components/TerritoryObjectives';
import { foundation, space } from '../components/theme';
import { useDesignTheme } from '../design/ThemeContext';
import { Action, EmptyState, openLocationSettings, Page } from '../components/ui';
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
  const { colors } = useDesignTheme();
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
      {first && <Card editorial>
        <Type variant="titleSecondary" header>{first.entry[lang]}</Type>
        <Type tone="textSecondary">{nextObjective(first, lang, units)}</Type>
        <Progress value={first.percent / 100} label={copy.own} />
        <Action label={copy.details} icon="territory" compact secondary onPress={() => open(first.entry.id)} />
      </Card>}
      {!!following.length && <View>{following.map((entry) => <EntryRow key={entry.entry.id}
        title={entry.entry[lang]} detail={nextObjective(entry, lang, units)} end={`${entry.percent} %`}
        icon={<FieldIcon name="territory" color={colors.interactive} />}
        onPress={() => open(entry.entry.id)} />)}</View>}
    </View>;
  }

  return <Page title={words.discover} navigationHeader editorial locationAlerts={false} profile={false}
    context={<Field label={words.search} search value={term} onChangeText={setTerm} maxLength={80} returnKeyType="search"
      autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />}>
    {term.trim() && !searching ? <Type tone="textSecondary">{copy.shortSearch}</Type> : null}
    {searching ? <>
      {!results && <ReadState loading={words.searchWaiting} failed={stableTerm === normalized && search.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: search.refresh }} />}
      {results && <>
        {!!results.territories.length && <View style={styles.chapter}><SectionHeading title={words.territories} />
          <View>{results.territories.map((place) => <EntryRow key={place.id}
            title={place[lang]} detail={[territoryWords.type[place.kind as keyof typeof territoryWords.type] ?? copy.territory,
              place.kind !== 'country' && results.countryNames.get(place.country)?.[lang]].filter(Boolean).join(' · ')}
            onPress={() => router.push({ pathname: '/territories', params: { id: place.id } })}
            icon={<FieldIcon name={place.kind === 'country' ? 'globe' : 'territory'} color={colors.interactive} size={19} />} />)}</View>
        </View>}
        {([['references', results.places.filter(({ category }) => category === 'city')],
          ['places', results.places.filter(({ category }) => category !== 'city')]] as const).map(([key, rows]) =>
          rows.length > 0 && <View key={key} style={styles.chapter}><SectionHeading title={words[key]} />
            <View>{rows.map((place) => landmarkRow(place))}</View></View>)}
        {!!results.markers.length && <View style={styles.chapter}><SectionHeading title={words.personalPins} />
          <View>{results.markers.map((pin) => <EntryRow key={pin.id} title={pin.name} detail={t[markerLabels[pin.category]]}
            icon={<FieldIcon name="pin" size={19} color={colors.interactive} />}
            onPress={() => router.navigate({ pathname: '/explore', params: {
              ...atlasCoordinates(pin.latitude, pin.longitude), markerId: String(pin.id),
            } })} />)}</View>
        </View>}
        {results.needsDetail && <Card><Type tone="textSecondary">{words.detailMissing}</Type>
          <Action label={words.download} compact secondary onPress={() => catalogs(results.detailCountry)} /></Card>}
        {!results.territories.length && !results.places.length && !results.markers.length &&
          <EmptyState title={words.noResults} message={copy.catalogCoverage} action={{ label: words.territories, onPress: () => router.push('/territories') }} />}
      </>}
    </> : <>
      <View style={styles.chapter}>
        {position && list?.nation && <SectionHeading title={list.region?.[lang] ?? list.nation[lang]}
          detail={scope === 'simulation' ? copy.simulationPosition : copy.inside} />}
        {!list ? <ReadState loading={t.loadingRecords} failed={suggestions.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: suggestions.refresh }} /> : !position && <Card editorial><Type variant="heading">{words.near}</Type><Type tone="textSecondary">{words.nearWithoutPosition}</Type>
          {scope === 'real' && <Action label={finding ? t.locating : words.yourLocation} icon="gps" secondary compact disabled={finding} onPress={() => { void locate(); }} />}
          {issue && <StateBlock kind="permission" title={t[issue]} />}
          {(issue === 'foregroundDenied' || issue === 'gpsDisabled') && <Action label={t.systemSettings} secondary compact
            onPress={() => openLocationSettings(issue === 'gpsDisabled')} />}
        </Card>}
      </View>
      {list && position && <View style={styles.chapter}><SectionHeading title={words.near} detail={copy.nearbyOnly} />
        {list.near.length ? <View>{list.near.map((place) => landmarkRow(place, true))}</View>
          : <Type tone="textSecondary">{placeWords.noPlaces}</Type>}</View>}
      {!!list?.regional.length && <View style={styles.chapter}><SectionHeading title={words.withinRegion} />
        <View>{list.regional.map((place) => landmarkRow(place, true))}</View></View>}
      {!!list?.references.length && <View style={styles.chapter}><SectionHeading title={words.references} />
        <View>{list.references.map((place) => landmarkRow(place, true))}</View></View>}
      {list && territoryGoals(words.nextTerritory, list.recommendations, true)}
      <View style={styles.chapter}>
        <Action label={words.optionalGoals} icon="chevron" secondary compact onPress={() => setGoalsOpen((open) => !open)} />
        {goalsOpen && <PersonalGoals key={`${scope}:${fogEpoch}`} now={now} visible={goalsVisible} />}
      </View>
      {list && territoryGoals(copy.lastTrips, list.unfinished)}
      {list?.missing && <Card><Type tone="textSecondary">{words.detailMissing}</Type>
        <Action label={words.download} compact secondary onPress={() => catalogs(list.nation?.country)} /></Card>}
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
  emblem: { width: 31, height: 31, resizeMode: 'contain' },
});
