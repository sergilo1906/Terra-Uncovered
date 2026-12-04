// L'atles suggereix llocs acreditables i ofereix una cerca local que no inicia cap expedició.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { EntryRow, ReadState, SectionHeading } from '../components/Editorial';
import { FieldIcon } from '../components/FieldIcon';
import { nextObjective } from '../components/TerritoryObjectives';
import { foundation, palette, space, typography } from '../components/theme';
import { Action, EmptyState, openLocationSettings, Page, Panel } from '../components/ui';
import { latestRecordedFix } from '../database/explorationRepository';
import { experience } from '../i18n/experience';
import { landmarkWords } from '../i18n/landmarks';
import type { StringKey } from '../i18n/strings';
import { unlockWords } from '../i18n/unlocks';
import type { LandmarkRow } from '../landmarks/catalog';
import { landmarkIcons } from '../landmarks/icons';
import { locateForMap } from '../location/tracking';
import { atlasCoordinates, discoverNearby, isVisitableLandmark, landmarkPosition, searchAtlas } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Fix } from '../types/exploration';
import { discoveryPosition } from '../utils/discoveryPosition';
import { formatDistance } from '../utils/format';
import { distanceMeters } from '../utils/geo';

export function DiscoverScreen() {
  const { lang, t, scope, fogEpoch, units, appActive } = useAtlasSession();
  const words = experience[lang];
  const placeWords = landmarkWords[lang];
  const territoryWords = unlockWords[lang];
  const router = useRouter();
  const [term, setTerm] = useState('');
  const [stableTerm, setStableTerm] = useState('');
  const [located, setLocated] = useState<Fix>();
  const [finding, setFinding] = useState(false);
  const [issue, setIssue] = useState<StringKey>();
  const load = useCallback(async () => {
    const current = discoveryPosition(scope, await latestRecordedFix(scope), located);
    return { ...(await discoverNearby(scope, current)), position: current };
  }, [located, scope]);
  const suggestions = useAtlasQuery(`${scope}:${fogEpoch}:${appActive}`, load);
  const recheck = suggestions.refresh;
  useFocusEffect(useCallback(() => { recheck(); }, [recheck]));
  useEffect(() => {
    const timer = setTimeout(() => setStableTerm(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const loadSearch = useCallback((current: () => boolean) => stableTerm.length >= 2 ? searchAtlas(stableTerm, scope, current) : Promise.resolve(undefined), [stableTerm, scope]);
  const search = useAtlasQuery(`${scope}:${fogEpoch}:${stableTerm}`, loadSearch);
  const searching = term.trim().length >= 2;
  const list = suggestions.data;
  const results = stableTerm === term.trim() ? search.data : undefined;
  const catalogs = () => router.push({ pathname: '/settings', params: { section: 'catalogs' } });

  function landmarkRow(place: LandmarkRow, distance = false) {
    const category = placeWords.categories[place.category];
    const relative = distance && list?.position ? formatDistance(distanceMeters(list.position, landmarkPosition(place)), lang, units) : '';
    const detail = [category, isVisitableLandmark(place) ? words.objective : words.reference,
      relative ? `${relative} ${words.straightLine}` : ''].filter(Boolean).join(' · ');
    return <EntryRow key={place.id} title={place[lang]} detail={detail} icon={<Image source={landmarkIcons[place.icon]}
      style={styles.emblem} accessible={false} />}
      onPress={() => router.push({ pathname: '/places', params: { placeId: place.id, country: place.country } })} />;
  }

  async function locate() {
    if (finding || scope !== 'real') return;
    setFinding(true);
    setIssue(undefined);
    try {
      const found = await locateForMap();
      if ('fix' in found) setLocated(found.fix);
      else setIssue(found.issue);
    } catch { setIssue('noPosition'); }
    finally { setFinding(false); }
  }

  return <Page title={words.discover} subtitle={words.discoverHint}>
    <TextInput value={term} onChangeText={setTerm} maxLength={80} returnKeyType="search"
      autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" accessibilityLabel={words.search}
      placeholder={words.search} placeholderTextColor={palette.muted} style={atlasFields.input} />
    {searching ? <>
      {!results && <ReadState loading={words.searchWaiting} failed={stableTerm === term.trim() && search.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: search.refresh }} />}
      {results && <>
        {results.needsDetail && <Panel><Text style={typography.body}>{words.detailMissing}</Text>
          <Action label={words.download} compact secondary onPress={catalogs} /></Panel>}
        {!!results.territories.length && <View style={styles.chapter}><SectionHeading title={words.territories} />
          <Panel style={styles.rows}>{results.territories.map((place) => <EntryRow key={place.id}
            title={place[lang]} detail={territoryWords.type[place.kind as keyof typeof territoryWords.type]}
            onPress={() => router.push({ pathname: '/territories', params: { id: place.id } })}
            icon={<FieldIcon name={place.kind === 'country' ? 'globe' : 'territory'} color={palette.rust} size={19} />} />)}</Panel>
        </View>}
        {([['references', results.places.filter(({ category }) => category === 'city')],
          ['places', results.places.filter(({ category }) => category !== 'city')]] as const).map(([key, rows]) =>
          rows.length > 0 && <View key={key} style={styles.chapter}><SectionHeading title={words[key]} />
            <Panel style={styles.rows}>{rows.map((place) => landmarkRow(place))}</Panel></View>)}
        {!!results.markers.length && <View style={styles.chapter}><SectionHeading title={words.personalPins} />
          <Panel style={styles.rows}>{results.markers.map((pin) => <EntryRow key={pin.id} title={pin.name}
            icon={<FieldIcon name="pin" size={19} color={palette.rust} />}
            onPress={() => router.navigate({ pathname: '/explore', params: {
              ...atlasCoordinates(pin.latitude, pin.longitude), markerId: String(pin.id),
            } })} />)}</Panel>
        </View>}
        {!results.territories.length && !results.places.length && !results.markers.length && <EmptyState title={words.search} message={words.noResults} />}
      </>}
    </> : <>
      <View style={styles.chapter}>
        <SectionHeading title={words.near} detail={list?.region?.[lang] ?? list?.nation?.[lang]} />
        {!list ? <ReadState loading={t.loadingRecords} failed={suggestions.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: suggestions.refresh }} /> : list.position ? (
          list.near.length ? <Panel style={styles.rows}>{list.near.map((place) => landmarkRow(place, true))}</Panel>
            : <Text style={typography.bodyLight}>{placeWords.noPlaces}</Text>
        ) : <Panel><Text style={typography.body}>{words.nearWithoutPosition}</Text>
          {scope === 'real' && <Action label={finding ? t.locating : words.yourLocation} icon="gps" secondary compact disabled={finding} onPress={() => { void locate(); }} />}
          {issue && <Text accessibilityRole="alert" style={typography.body}>{t[issue]}</Text>}
          {(issue === 'foregroundDenied' || issue === 'gpsDisabled') && <Action label={t.systemSettings} secondary compact
            onPress={() => openLocationSettings(issue === 'gpsDisabled')} />}
        </Panel>}
        {list?.missing && <Panel><Text style={typography.body}>{words.detailMissing}</Text>
          <Action label={words.download} compact secondary onPress={catalogs} /></Panel>}
      </View>
      {!!list?.recommendations.length && <View style={styles.chapter}><SectionHeading title={words.nextTerritory} />
        <Panel style={styles.rows}>{list.recommendations.map((entry) => <EntryRow key={entry.entry.id}
          title={entry.entry[lang]} detail={nextObjective(entry, lang, units)} end={`${entry.percent} %`}
          icon={<FieldIcon name="territory" color={palette.rust} /> }
          onPress={() => router.push({ pathname: '/territories', params: { id: entry.entry.id } })} />)}</Panel>
      </View>}
      {!!list?.regional.length && <View style={styles.chapter}><SectionHeading title={words.withinRegion} />
        <Panel style={styles.rows}>{list.regional.map((place) => landmarkRow(place, true))}</Panel></View>}
      {!!list?.references.length && <View style={styles.chapter}><SectionHeading title={words.references} />
        <Panel style={styles.rows}>{list.references.map((place) => landmarkRow(place, true))}</Panel></View>}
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
