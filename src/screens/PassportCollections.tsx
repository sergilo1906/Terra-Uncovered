// Les col·leccions reutilitzen les visites i els catàlegs verificats. No tenen premis ni terminis.
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { AtlasStamp, EntryRow, ReadState } from '../components/Editorial';
import { Action, EmptyState, Panel } from '../components/ui';
import { typography } from '../components/theme';
import { database } from '../database/database';
import { type DiscoveryStamp } from '../database/discoveryLedger';
import { landmarkVisits } from '../database/landmarkVisits';
import { worldCountries } from '../geography/catalog';
import { experience } from '../i18n/experience';
import { type LandmarkRow, nationalCapitals, territoryLandmarks, visitableCastles } from '../landmarks/catalog';
import { isVisitableLandmark } from '../services/discoverAtlas';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { ExplorationScope } from '../types/exploration';
import { formatNumber } from '../utils/format';

const collections = ['europeanCapitals', 'irishCastles', 'catalanPlaces', 'naturalPlaces', 'europeanCountries', 'historicalPlaces'] as const;
export type Collection = typeof collections[number];
type CollectionItem = { id: string; en: string; es: string; country?: string; visited: boolean; territory?: string };

async function loadCollection(kind: Collection, scope: ExplorationScope, stamps: DiscoveryStamp[]) {
  if (kind === 'europeanCountries' || kind === 'europeanCapitals') {
    const europe = (await worldCountries()).filter((entry) => entry.detail.continent === 'Europe');
    const codes = new Set(europe.map(({ country }) => country));
    if (kind === 'europeanCountries') {
      const visited = new Set(stamps.filter(({ kind }) => kind === 'countryVisit').map(({ country }) => country));
      return { completeSet: true, rows: europe.map((row) => ({
        ...row, territory: row.id, visited: visited.has(row.country),
      })) };
    }
    const places = (await nationalCapitals() ?? []).filter((place) => codes.has(place.country) && place.dwell > 0);
    return { completeSet: true, rows: await withVisits(places, scope) };
  }
  if (kind === 'irishCastles' || kind === 'catalanPlaces') {
    const places = kind === 'irishCastles' ? await visitableCastles('IRL')
      : (await territoryLandmarks('ESP', 'region:ESP:CT'))?.places.filter((place) => place.eligible && isVisitableLandmark(place));
    return { completeSet: true, rows: await withVisits(places ?? [], scope) };
  }
  const db = await database(scope);
  const categories = kind === 'naturalPlaces' ? ['nature', 'landscape'] : ['heritage', 'history'];
  const rows = await db.getAllAsync<{ id: string; en: string; es: string; territories: string }>(
    'SELECT place AS id,name_en AS en,name_es AS es,territories FROM poi_visits WHERE category IN (?,?) ORDER BY first_at DESC,place',
    ...categories);
  return { completeSet: false, rows: rows.map((row) => ({
    ...row, visited: true, country: (JSON.parse(row.territories) as string[]).find((id) => id.startsWith('country:'))?.split(':')[1],
  })) };
}

async function withVisits(places: LandmarkRow[], scope: ExplorationScope): Promise<CollectionItem[]> {
  const visits = await landmarkVisits(places.map(({ id }) => id), scope);
  return places.map(({ id, en, es, country }) => ({ id, en, es, country, visited: visits.has(id) }));
}

export function PassportCollections({ stamps, kind, select }: {
  stamps: DiscoveryStamp[]; kind?: Collection; select: (collection: Collection) => void;
}) {
  const { lang, t, scope, fogEpoch } = useAtlasSession();
  const router = useRouter();
  const words = experience[lang];
  const [limit, setLimit] = useState(20);
  const load = useCallback(() => kind ? loadCollection(kind, scope, stamps) : Promise.resolve(undefined), [kind, scope, stamps]);
  const result = useAtlasQuery(`${scope}:${fogEpoch}:${kind}`, load);
  const data = result.data;
  if (!kind) return <Panel>{collections.map((key) => <EntryRow key={key} title={words[key]}
      icon={<AtlasStamp tone={key === 'europeanCountries' ? 'country' : key === 'europeanCapitals' ? 'capital' : 'landmark'} size={36} />}
      onPress={() => select(key)} />)}</Panel>;
  return <Panel>
        {!data ? <ReadState dark={false} loading={t.loadingRecords} failed={result.failed ? t.databaseError : undefined}
          retry={{ label: t.retry, onPress: result.refresh }} /> : <>
          {data.completeSet && data.rows.length > 0 && <Text style={typography.body}>
            {formatNumber(data.rows.filter(({ visited }) => visited).length, lang)} / {formatNumber(data.rows.length, lang)} · {words.collectionScope}
          </Text>}
          {!data.rows.length && <EmptyState icon="badge" message={words.collectionEmpty} />}
          {data.rows.slice(0, limit).map((item: CollectionItem) => <EntryRow key={item.id}
            title={item[lang]} end={item.visited ? words.entered : words.pending}
            onPress={() => item.territory ? router.push({ pathname: '/territories', params: { id: item.territory } })
              : router.push({ pathname: '/places', params: { placeId: item.id, country: item.country } })} />)}
          {limit < data.rows.length && <Action compact secondary label={words.more} onPress={() => setLimit((value) => value + 20)} />}
        </>}
  </Panel>;
}
