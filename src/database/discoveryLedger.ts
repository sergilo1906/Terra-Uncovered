// Agrupa els descobriments confirmats per a les pantalles. Consultar el quadern no dona cap premi.
import { geographyManifest, landmarkManifest, worldCountries } from '../geography/catalog';
import { currentCatalogId, equivalents } from '../geography/model';
import { nationalCapitals } from '../landmarks/catalog';
import type { ExplorationScope, Trip } from '../types/exploration';
import { dayKey } from '../utils/calendar';
import { getPeriodTotals } from './atlasRepository';
import { database, withFreshDatabase } from './database';
import { readSnapshot } from './transaction';
import { passportSummaryQuery } from './progressReadSql';
import { type LandmarkVisit } from './landmarkVisits';
import { listPassport, type PassportStamp } from './passport';
import type { Award } from './unlocks';
import type { SQLiteDatabase } from 'expo-sqlite';

export type StampKind = 'countryVisit' | 'regionVisit' | 'cityVisit' | 'countryAward' | 'zoneAward' | 'regionAward' | 'capital' | 'landmark';
export type DiscoveryStamp = {
  key: string;
  kind: StampKind;
  en: string;
  es: string;
  when: number;
  last?: number;
  country?: string;
  countryEn?: string;
  countryEs?: string;
  continent?: string;
  territory?: string;
  place?: string;
  legacy?: PassportStamp;
  award?: Pick<Award, 'method' | 'rules_version'>;
};
type CountryFact = { territory_id: string; first_seen_at: number; last_seen_at: number };
type Period = { from: number; to: number };
const timeline = 'timestamp>=? AND timestamp<?';

let capitalIndex: Promise<Map<string, { id: string; country: string }>> | undefined;
function capitalKeys() {
  capitalIndex ??= nationalCapitals().then((places) => new Map((places ?? []).flatMap((place) =>
    equivalents(place.id, landmarkManifest.equivalences).map((key) => [key, place] as const))))
    .catch((error: unknown) => { capitalIndex = undefined; throw error; });
  return capitalIndex;
}

export async function passportLedger(scope: ExplorationScope) {
  const [countries, capitals] = await Promise.all([worldCountries(), capitalKeys()]);
  const [legacy, visited, awards, places] = await withFreshDatabase((connection) => readSnapshot(connection, (db) => Promise.all([
    listPassport(scope, db), db.getAllAsync<CountryFact>("SELECT territory_id,first_seen_at,last_seen_at FROM geography_visits WHERE territory_id LIKE 'country:%'"),
    db.getAllAsync<Award>('SELECT * FROM unlock_awards ORDER BY unlocked_at DESC,territory'),
    db.getAllAsync<LandmarkVisit>('SELECT * FROM poi_visits ORDER BY first_at DESC,place'),
  ])), scope);
  const codes = new Map(countries.map((country) => [country.country, country]));
  const legacyCodes = new Map(countries.filter((country) => country.detail.legacyId)
    .map((country) => [country.detail.legacyId, country]));
  const stamps = new Map<string, DiscoveryStamp>();
  for (const stamp of legacy) {
    const nation = legacyCodes.get(stamp.kind === 'region' ? stamp.id.split('-')[0] : stamp.id);
    const kind = stamp.kind === 'country' ? 'countryVisit' : stamp.kind === 'region' ? 'regionVisit' : 'cityVisit';
    const key = stamp.kind === 'country' && nation ? nation.id : `${stamp.kind}:${stamp.id}`;
    stamps.set(key, { key, kind, en: stamp.nameEn, es: stamp.nameEs, when: stamp.first,
      country: nation?.country, continent: nation?.detail.continent, territory: kind === 'countryVisit' ? nation?.id : undefined, legacy: stamp });
  }
  for (const visit of visited) {
    const key = currentCatalogId(visit.territory_id, geographyManifest.equivalences);
    const code = key.split(':')[1];
    const nation = codes.get(code);
    const previous = stamps.get(key);
    stamps.set(key, { key, kind: 'countryVisit', en: nation?.en ?? previous?.en ?? code, es: nation?.es ?? previous?.es ?? code,
      when: earliestStampDate(visit.first_seen_at, previous?.when), last: Math.max(visit.last_seen_at, previous?.last ?? 0), country: code,
      territory: key, continent: nation?.detail.continent, legacy: previous?.legacy });
  }
  const ownAwards = new Map<string, Award>();
  for (const award of awards) {
    const id = currentCatalogId(award.territory, geographyManifest.equivalences);
    const old = ownAwards.get(id);
    if (!old || (knownStampDate(award.unlocked_at) && (!knownStampDate(old.unlocked_at) || award.unlocked_at < old.unlocked_at))) ownAwards.set(id, award);
  }
  for (const [id, award] of ownAwards) {
    const code = id.split(':')[1];
    const key = `award:${id}`;
    stamps.set(key, {
      key, kind: award.kind === 'country' ? 'countryAward' : award.kind === 'zone' ? 'zoneAward' : 'regionAward',
      en: award.name_en, es: award.name_es, when: award.unlocked_at, territory: id, country: code, continent: codes.get(code)?.detail.continent,
      award: { method: award.method, rules_version: award.rules_version },
    });
  }
  for (const visit of places) {
    const id = currentCatalogId(visit.place, landmarkManifest.equivalences);
    const capital = capitals.get(id) ?? capitals.get(visit.place);
    // Una ciutat de referència no és una capital nacional ni un monument acreditat.
    if (!capital && visit.category === 'city') continue;
    const territories = JSON.parse(visit.territories) as string[];
    const code = capital?.country ?? territories.find((id) => id.startsWith('country:'))?.split(':')[1];
    const key = `place:${id}`;
    const old = stamps.get(key);
    const names = old && knownStampDate(old.when) && old.when <= visit.first_at ? old : { en: visit.name_en, es: visit.name_es };
    stamps.set(key, { key, kind: capital ? 'capital' : 'landmark', en: names.en, es: names.es,
      when: earliestStampDate(visit.first_at, old?.when), last: Math.max(visit.last_at, old?.last ?? 0),
      place: id, country: code ?? old?.country, continent: code ? codes.get(code)?.detail.continent : old?.continent });
  }
  return [...stamps.values()].map((stamp) => {
    const country = stamp.country ? codes.get(stamp.country) : undefined;
    return { ...stamp, countryEn: country?.en, countryEs: country?.es };
  });
}

function emptyCounts(): Record<StampKind, number> {
  return { countryVisit: 0, regionVisit: 0, cityVisit: 0, countryAward: 0, zoneAward: 0, regionAward: 0, capital: 0, landmark: 0 };
}

export function knownStampDate(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
}

export function stampDates(stamps: Pick<DiscoveryStamp, 'when'>[]) {
  let first: number | undefined, last: number | undefined;
  for (const { when } of stamps) {
    if (!knownStampDate(when)) continue;
    first = first === undefined ? when : Math.min(first, when);
    last = last === undefined ? when : Math.max(last, when);
  }
  return { first, last };
}

function earliestStampDate(current: number, previous?: number) {
  return !knownStampDate(previous) ? current : knownStampDate(current) ? Math.min(current, previous) : previous;
}

export function stampInPeriod(when: number, period?: Period) {
  return !period || knownStampDate(when) && when >= period.from && when < period.to;
}

export function countStamps(stamps: DiscoveryStamp[], period?: Period) {
  const counts = emptyCounts();
  for (const stamp of stamps) if (stampInPeriod(stamp.when, period)) counts[stamp.kind]++;
  return counts;
}

export async function passportSummary(scope: ExplorationScope, period?: Period) {
  const [countries, capitals] = await Promise.all([worldCountries(), capitalKeys()]);
  const aliases = (source: typeof geographyManifest.equivalences) =>
    Object.fromEntries(Object.keys(source).map((id) => [id, currentCatalogId(id, source)]));
  const legacy = Object.fromEntries(countries.filter(({ detail }) => detail.legacyId).map((entry) => [entry.detail.legacyId, entry.id]));
  // SQLite agrupa les primeres dates abans de filtrar. El mòbil només rep recomptes i claus dels contorns sol·licitables.
  const rows = await (await database(scope)).getAllAsync<{ kind: StampKind; total: number; ids: string | null }>(passportSummaryQuery(!!period),
  JSON.stringify(legacy), JSON.stringify(aliases(geographyManifest.equivalences)), JSON.stringify(aliases(landmarkManifest.equivalences)),
  JSON.stringify([...capitals.keys()]), ...(period ? [period.from, period.to] : []));
  const counts = emptyCounts();
  const awarded: string[] = [];
  for (const row of rows) {
    counts[row.kind] = row.total;
    if (row.ids) awarded.push(...JSON.parse(row.ids) as string[]);
  }
  return { counts, awarded: awarded.sort() };
}

export function postcardCountries(stamps: DiscoveryStamp[], before?: number, since?: number) {
  // Les postals només reben identificadors de països i territoris sencers, mai punts de la ruta.
  const countries = stamps.filter(({ kind, when }) => (kind === 'countryVisit' || kind === 'countryAward') &&
    (before === undefined || knownStampDate(when) && when < before) && (since === undefined || knownStampDate(when) && when >= since));
  return {
    ids: [...new Set(countries.flatMap(({ territory }) => territory ? [territory] : []))],
    legacy: countries.flatMap(({ territory, legacy }) => !territory && legacy?.kind === 'country' ? [legacy] : []),
  };
}

export async function progressInPeriod(scope: ExplorationScope, from: Date, to: Date, connection?: SQLiteDatabase) {
  const db = connection ?? await database(scope);
  const initial = from.getTime(), final = to.getTime();
  const [totals, distance] = await Promise.all([
    getPeriodTotals(scope, dayKey(from.getTime()), dayKey(to.getTime()), db),
    db.getFirstAsync<{ meters: number }>(`SELECT COALESCE(SUM(mm),0)/1000.0 AS meters FROM unlock_lines WHERE ${timeline}`, initial, final),
  ]);
  return { ...totals, newMeters: distance?.meters ?? 0 };
}

export async function allNewMeters(scope: ExplorationScope, connection?: SQLiteDatabase) {
  const distance = await (connection ?? await database(scope)).getFirstAsync<{ meters: number }>('SELECT millimeters/1000.0 AS meters FROM unlock_distance WHERE id=1');
  return distance?.meters ?? 0;
}

export async function territoryCandidates(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<{ id: string }>(`SELECT territory_id AS id FROM geography_visits v
    WHERE NOT EXISTS(SELECT 1 FROM unlock_awards a WHERE a.territory=v.territory_id)
    ORDER BY v.last_seen_at DESC, v.territory_id LIMIT 12`);
}

export async function recentVisitedTerritories(scope: ExplorationScope) {
  return (await database(scope)).getAllAsync<{ id: string; last: number }>(`SELECT territory_id AS id,last_seen_at AS last
    FROM geography_visits ORDER BY last_seen_at DESC,territory_id LIMIT 24`);
}

export async function expeditionDiscoveries(scope: ExplorationScope, trip: Trip & { endedAt: number }) {
  const capitals = await capitalKeys();
  return withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    const [distance, awards, places] = await Promise.all([
      // Si dos viatges comparteixen l'hora d'un tram, no podem confirmar els metres de cadascun.
      db.getFirstAsync<{ meters: number | null; recorded: number }>(`SELECT
      (SELECT SUM(l.mm)/1000.0 FROM unlock_lines l WHERE l.timestamp>=? AND l.timestamp<?
        AND EXISTS(SELECT 1 FROM territory_strokes s WHERE s.trip_id=? AND s.timestamp=l.timestamp)
        AND NOT EXISTS(SELECT 1 FROM territory_strokes s WHERE s.trip_id<>? AND s.timestamp=l.timestamp)) AS meters,
      EXISTS(SELECT 1 FROM territory_strokes s WHERE s.trip_id=? AND s.origin_lat IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM territory_strokes s CROSS JOIN unlock_distance d
        WHERE s.trip_id=? AND (s.trip_id,s.timestamp)>(d.trip,d.timestamp))
      AND NOT EXISTS(SELECT 1 FROM territory_strokes s JOIN territory_strokes other USING(timestamp)
        WHERE s.trip_id=? AND s.origin_lat IS NOT NULL AND other.trip_id<>s.trip_id) AS recorded`,
      trip.startedAt, trip.endedAt + 1, trip.id, trip.id, trip.id, trip.id, trip.id),
      // Si l'hora cau en més d'una expedició, el premi continua al passaport.
      db.getAllAsync<Award>(`SELECT * FROM unlock_awards a WHERE unlocked_at BETWEEN ? AND ?
      AND NOT EXISTS(SELECT 1 FROM trips t WHERE t.id<>? AND t.started_at<=a.unlocked_at
        AND (t.ended_at IS NULL OR t.ended_at>=a.unlocked_at))
      ORDER BY unlocked_at,territory`, trip.startedAt, trip.endedAt, trip.id),
      db.getAllAsync<LandmarkVisit & { capital: number }>(`WITH capitals AS (SELECT value AS id FROM json_each(?))
      SELECT v.*, capitals.id IS NOT NULL AS capital FROM poi_visits v JOIN poi_events e USING(place)
      LEFT JOIN capitals ON capitals.id=v.place
      WHERE (v.category<>'city' OR capitals.id IS NOT NULL) AND e.discovered_at BETWEEN ? AND ?
      AND NOT EXISTS(SELECT 1 FROM trips t WHERE t.id<>? AND t.started_at<=e.discovered_at
        AND (t.ended_at IS NULL OR t.ended_at>=e.discovered_at))
      ORDER BY e.discovered_at,v.place`, JSON.stringify([...capitals.keys()]), trip.startedAt, trip.endedAt, trip.id),
    ]);
    return { newMeters: distance?.recorded ? distance.meters ?? 0 : undefined, awards, places };
  }), scope);
}

export async function discoveriesAfter(scope: ExplorationScope, start: number, until: number) {
  const db = await database(scope);
  const [distance, land, awards, places] = await Promise.all([
    db.getFirstAsync<{ value: number }>(`SELECT COALESCE(SUM(mm),0)/1000.0 AS value FROM unlock_lines WHERE ${timeline}`, start, until),
    db.getFirstAsync<{ value: number }>('SELECT COALESCE(SUM(area),0) AS value FROM cells WHERE first_discovered_at>=? AND first_discovered_at<?', start, until),
    db.getFirstAsync<{ value: number }>('SELECT COUNT(*) AS value FROM unlock_awards WHERE unlocked_at>=? AND unlocked_at<?', start, until),
    db.getFirstAsync<{ value: number }>(`SELECT COUNT(*) AS value FROM poi_events e JOIN poi_visits v USING(place)
      WHERE v.category<>'city' AND e.discovered_at>=? AND e.discovered_at<?`, start, until),
  ]);
  return { newMeters: distance?.value ?? 0, area: land?.value ?? 0, awards: awards?.value ?? 0, places: places?.value ?? 0 };
}
