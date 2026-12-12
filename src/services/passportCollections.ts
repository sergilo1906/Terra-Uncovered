// Cada col·lecció indica si té un conjunt definit, una mostra parcial o un historial obert.
import { database } from '../database/database';
import type { DiscoveryEntry } from '../database/discoveryPresentations';
import type { DiscoveryStamp } from '../database/discoveryLedger';
import { landmarkVisits } from '../database/landmarkVisits';
import { landmarkManifest, worldCountries } from '../geography/catalog';
import { currentCatalogId } from '../geography/model';
import { collectionLandmarks, isVisitableLandmark, nationalCapitals, type LandmarkRow, visitableCastles } from '../landmarks/catalog';
import type { ExplorationScope } from '../types/exploration';

export const collections = ['europeanCapitals', 'irishCastles', 'catalanPlaces', 'naturalPlaces', 'europeanCountries', 'historicalPlaces'] as const;
export type Collection = typeof collections[number];
type CollectionItem = { id: string; en: string; es: string; country?: string; visited: boolean; territory?: string };
export const collectionPageSize = 20;

async function withVisits(places: LandmarkRow[], scope: ExplorationScope) {
  const keys = new Map(places.map((place) => [currentCatalogId(place.id, landmarkManifest.equivalences), place]));
  const visits = await landmarkVisits([...keys.keys()], scope);
  return [...keys].map(([id, { en, es, country }]) => ({ id, en, es, country, visited: visits.has(id) }));
}

async function closedPage(kind: Collection, scope: ExplorationScope, stamps: DiscoveryStamp[]) {
  if (kind === 'europeanCountries' || kind === 'europeanCapitals') {
    const europe = (await worldCountries()).filter((entry) => entry.detail.continent === 'Europe');
    if (kind === 'europeanCountries') {
      const visited = new Set(stamps.filter(({ kind }) => kind === 'countryVisit').map(({ country }) => country));
      return { coverage: 'catalog' as const, rows: europe.map((row) => ({
        id: row.id, en: row.en, es: row.es, territory: row.id, visited: visited.has(row.country),
      })) };
    }
    const codes = new Set(europe.map(({ country }) => country));
    const places = (await nationalCapitals() ?? []).filter((place) => codes.has(place.country) && isVisitableLandmark(place));
    return { coverage: 'partial' as const, rows: await withVisits(places, scope) };
  }
  if (kind === 'irishCastles') {
    const castles = await visitableCastles('IRL');
    return { coverage: castles?.length ? 'catalog' as const : 'partial' as const, country: 'IRL',
      rows: await withVisits((castles ?? []).filter(isVisitableLandmark), scope) };
  }
  const { detailed, places } = await collectionLandmarks('ESP', 'region:ESP:CT');
  return { coverage: detailed && places.length ? 'catalog' as const : 'partial' as const, country: 'ESP', rows: await withVisits(places, scope) };
}

// Només una visita nova a un catàleg tancat pot completar una col·lecció.
export async function completedCollections(newEntries: readonly DiscoveryEntry[]) {
  const relevant = newEntries.filter(({ kind }) => kind === 'country' || kind === 'place');
  if (!relevant.length) return [];
  const checked: { collection: Collection; cause: DiscoveryEntry }[] = [];
  if (relevant.some(({ kind }) => kind === 'country')) {
    const countries = await worldCountries();
    const db = await database('real');
    const visited = await db.getAllAsync<{ id: string }>(`
      SELECT territory_id AS id FROM geography_visits WHERE territory_id LIKE 'country:%'
      UNION SELECT id FROM visited_places WHERE kind='country'`);
    const ids = new Set(visited.map(({ id }) => id));
    const stamps = countries.filter(({ id, detail }) => ids.has(id) || ids.has(detail.legacyId ?? ''))
      .map(({ country }): DiscoveryStamp => ({ key: country, country, when: 0, kind: 'countryVisit', en: '', es: '' }));
    const group = await closedPage('europeanCountries', 'real', stamps);
    const cause = relevant.find(({ kind, entity }) => kind === 'country' && group.rows.some(({ id }) => id === entity));
    if (cause && group.rows.length && group.rows.every(({ visited }) => visited))
      checked.push({ collection: 'europeanCountries', cause });
  }
  for (const [country, collection] of [['IRL', 'irishCastles'], ['ESP', 'catalanPlaces']] as const) {
    const visits = relevant.filter((entry) => entry.kind === 'place' && entry.country === country);
    if (!visits.length) continue;
    const group = await closedPage(collection, 'real', []);
    const cause = visits.find(({ entity }) => group.rows.some(({ id }) => id === currentCatalogId(entity, landmarkManifest.equivalences)));
    if (cause && group.coverage === 'catalog' && group.rows.length && group.rows.every(({ visited }) => visited))
      checked.push({ collection, cause });
  }
  return checked;
}

export async function collectionPage(kind: Collection, scope: ExplorationScope, stamps: DiscoveryStamp[], page: number) {
  const offset = page * collectionPageSize;
  if (kind === 'naturalPlaces' || kind === 'historicalPlaces') {
    const aliases = Object.fromEntries(Object.keys(landmarkManifest.equivalences)
      .map((id) => [id, currentCatalogId(id, landmarkManifest.equivalences)]));
    const categories = kind === 'naturalPlaces' ? ['nature', 'landscape'] : ['heritage', 'history'];
    // Pàgines limitades: SQLite compta i descarta els duplicats abans de retornar els noms al quadern.
    const rows = await (await database(scope)).getAllAsync<{ id: string; en: string; es: string; territories: string; total: number }>(`WITH
      aliases AS MATERIALIZED(SELECT key,value FROM json_each(?)),
      visits AS (
        SELECT COALESCE(a.value,p.place) AS id,name_en AS en,name_es AS es,territories,first_at,
          ROW_NUMBER() OVER(PARTITION BY COALESCE(a.value,p.place) ORDER BY first_at,p.place) AS choice
        FROM poi_visits p LEFT JOIN aliases a ON a.key=p.place WHERE category IN (?,?)
      ) SELECT id,en,es,territories,COUNT(*) OVER() AS total FROM visits WHERE choice=1
        ORDER BY first_at DESC,id LIMIT ? OFFSET ?`, JSON.stringify(aliases), ...categories, collectionPageSize, offset);
    const count = rows[0]?.total ?? 0;
    return { coverage: 'open' as const, country: undefined, total: count, visited: count, rows: rows.map((row): CollectionItem => ({
      id: row.id, en: row.en, es: row.es, visited: true,
      country: (JSON.parse(row.territories) as string[]).find((id) => id.startsWith('country:'))?.split(':')[1],
    })) };
  }
  const data = await closedPage(kind, scope, stamps);
  return { ...data, total: data.rows.length, visited: data.rows.filter(({ visited }) => visited).length,
    rows: data.rows.slice(offset, offset + collectionPageSize) as CollectionItem[] };
}
