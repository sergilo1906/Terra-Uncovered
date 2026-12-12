// Reprodueix les mostres confirmades pel GPS i desa el candidat, la visita i el seu primer avís.
import type { SQLiteDatabase } from 'expo-sqlite';
import { landmarkManifest } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { currentCatalogId, equivalents } from '../geography/model';
import { type LandmarkRow, landmarkEvidence, landmarkInfo } from '../landmarks/catalog';
import { placeSampling } from '../landmarks/rules';
import { canConfirmVisit, nextCandidate, type VisitCandidate } from '../landmarks/visit';
import { canRecordBeta, recordBetaBatch } from '../services/betaMetrics';
import type { ExplorationScope, Fix } from '../types/exploration';
import { createCatalogQueue } from './catalogQueue';
import { database, write } from './database';

type Sample = Fix & { trip: number; session: number; country: string | null };
type SavedCandidate = VisitCandidate & { place: string };
type PreviousVisit = LandmarkVisit & { firstKnown: number };
type Observed = NonNullable<Awaited<ReturnType<typeof landmarkEvidence>>>;
export type LandmarkVisit = { place: string; name_en: string; name_es: string; category: string;
  first_at: number; last_at: number; dwell: number; visits: number; territories: string; version: number };

const batchSize = 16;
const listeners = new Set<() => void>();

export function subscribeLandmarkEvents(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function previousVisit(db: SQLiteDatabase, id: string) {
  const keys = equivalents(id, landmarkManifest.equivalences);
  return db.getFirstAsync<PreviousVisit>(`SELECT *,MIN(first_at) OVER () AS firstKnown FROM poi_visits
    WHERE place IN (${keys.map(() => '?').join(',')})
    ORDER BY last_at DESC, place LIMIT 1`, ...keys);
}

async function confirm(db: SQLiteDatabase, place: LandmarkRow, candidate: VisitCandidate, previous: LandmarkVisit | null) {
  const key = previous?.place ?? place.id;
  const land = landmarkInfo(place).territories;
  const original: string[] = previous ? JSON.parse(previous.territories) as string[] : [];
  const territories = JSON.stringify([...new Set([...original, ...land])].sort());
  if (previous) {
    // L'UPDATE normal respecta l'INSERT OR IGNORE dels vincles executat pel trigger.
    await db.runAsync(`UPDATE poi_visits SET first_at=MIN(first_at,?), last_at=MAX(last_at,?),
      dwell=dwell+?, visits=visits+1, territories=?, version=MAX(version,?) WHERE place=?`,
    candidate.sample_at, candidate.sample_at, candidate.dwell, territories, landmarkManifest.version, key);
  } else {
    await db.runAsync('INSERT INTO poi_visits VALUES (?,?,?,?,?,?,?,1,?,?)',
      key, place.en, place.es, place.category, candidate.sample_at, candidate.sample_at,
      candidate.dwell, territories, landmarkManifest.version);
  }
  // Una estada anterior pot corregir la data del mateix avís. En conservem l'estat i no en creem cap altre.
  await db.runAsync(`INSERT INTO poi_events (place,discovered_at) VALUES (?,?) ON CONFLICT(place)
    DO UPDATE SET discovered_at=excluded.discovered_at WHERE excluded.discovered_at<poi_events.discovered_at`, key, candidate.sample_at);
}

async function saveSample(db: SQLiteDatabase, point: Sample, result: Observed, country?: string) {
  const exists = await db.getFirstAsync<{ country: string | null }>(
    'SELECT country FROM poi_evidence WHERE trip_id=? AND timestamp=?', point.trip, point.timestamp);
  if (!exists || exists.country !== point.country) return;
  const ids = [...result.nearby.keys()];
  const queried = await db.getAllAsync<SavedCandidate>(`SELECT * FROM poi_candidates WHERE trip_id=? AND
    (sample_at>=? ${ids.length ? `OR place IN (${ids.map(() => '?').join(',')})` : ''})`,
  point.trip, point.timestamp - placeSampling.toleratedGapMs, ...ids);
  const previous = new Map(queried.map((row) => [row.place, row]));
  let changed = false;
  let firstLandmarks = 0;
  for (const id of new Set([...ids, ...previous.keys()])) {
    const area = result.nearby.get(id);
    const before = previous.get(id);
    if (!area && (!result.detailed || before?.state === 'outside')) continue;
    const rule = area?.place ?? { dwell: 1, category: 'city' as const, elevation: null };
    const candidate = nextCandidate(before, point, point.session, area?.approach ?? 'outside', rule);
    if (!candidate) continue;
    if (area && candidate.state === 'inside' && !candidate.counted && candidate.dwell >= area.place.dwell) {
      const visit = await previousVisit(db, id);
      if (canConfirmVisit(candidate, area.place.dwell, visit?.last_at, visit?.firstKnown)) {
        await confirm(db, area.place, candidate, visit);
        if (!visit && area.place.category !== 'city') firstLandmarks++;
        candidate.counted = 1;
        changed = true;
      }
    }
    await db.runAsync(`INSERT INTO poi_candidates VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(place,trip_id) DO UPDATE SET session=excluded.session,first_at=excluded.first_at,sample_at=excluded.sample_at,
        inside_at=excluded.inside_at,dwell=excluded.dwell,samples=excluded.samples,state=excluded.state,counted=excluded.counted,
        latitude=excluded.latitude,longitude=excluded.longitude,accuracy=excluded.accuracy`,
    id, point.trip, candidate.session, candidate.first_at, candidate.sample_at, candidate.inside_at, candidate.dwell, candidate.samples,
    candidate.state, candidate.counted, candidate.latitude, candidate.longitude, candidate.accuracy);
  }
  if (!result.detailed && country && landmarkManifest.packs[country]) {
    await db.runAsync('UPDATE poi_evidence SET country=? WHERE trip_id=? AND timestamp=?', country, point.trip, point.timestamp);
  } else {
    await db.runAsync('DELETE FROM poi_evidence WHERE trip_id=? AND timestamp=?', point.trip, point.timestamp);
    await db.runAsync(`DELETE FROM poi_candidates WHERE trip_id=? AND
      ((?=0 AND NOT EXISTS (SELECT 1 FROM trips WHERE ended_at IS NULL AND paused_at IS NOT NULL))
        OR EXISTS (SELECT 1 FROM trips WHERE id=? AND ended_at IS NOT NULL)) AND
      NOT EXISTS (SELECT 1 FROM poi_evidence WHERE trip_id=?) AND
      NOT EXISTS (SELECT 1 FROM gps_runtime WHERE json_extract(motion,'$.idleLandmark.trip')=?)`,
    point.trip, point.trip, point.trip, point.trip, point.trip);
  }
  return { changed, firstLandmarks };
}

async function resolveBatch(country?: string, scope: ExplorationScope = 'real') {
  const db = await database(scope);
  const batch = await db.getAllAsync<Sample>(`SELECT trip_id AS trip,timestamp,session,latitude,longitude,accuracy,speed,
    altitude,altitude_accuracy AS altitudeAccuracy,country FROM poi_evidence
    WHERE country ${country ? '= ?' : 'IS NULL'} ORDER BY timestamp,trip_id LIMIT ?`, ...(country ? [country, batchSize] : [batchSize]));
  const resolved: { point: Sample; observed: Observed; owner?: string }[] = [];
  for (const point of batch) {
    const location = point.country ? null : await locateTerritories(point);
    if (location?.status === 'unavailable') break;
    const uncertainCountry = location?.ambiguousKinds.includes('country');
    const owner = point.country ?? (uncertainCountry ? undefined : location?.country?.country);
    const observed = uncertainCountry ? { nearby: new Map(), detailed: false } : await landmarkEvidence(point, owner);
    if (!observed || (country && !observed.detailed)) break;
    resolved.push({ point, observed, owner });
  }
  if (resolved.length) {
    const measure = scope === 'real' && canRecordBeta();
    const { changed, discoveries } = await write(async (db) => {
      let changed = false;
      const discoveries: { at: number; count: number }[] = [];
      for (const { point, observed, owner } of resolved) {
        const saved = await saveSample(db, point, observed, owner);
        if (!saved) continue;
        changed ||= saved.changed;
        if (measure && saved.firstLandmarks) discoveries.push({ at: point.timestamp, count: saved.firstLandmarks });
      }
      return { changed, discoveries };
    }, scope);
    if (changed) for (const listener of listeners) listener();
    if (discoveries.length) await recordBetaBatch(discoveries.map(({ at, count }) => ({ at, counts: { landmarks: count } })));
  }
  return resolved.length === batchSize;
}

export const resolveLandmarkSamples = createCatalogQueue(resolveBatch);
export const resolveSimulatedLandmarkSamples = createCatalogQueue((country) => resolveBatch(country, 'simulation'));

export function replayLandmarkCountry(code: string, drain = true) {
  return resolveLandmarkSamples({ country: code, drain });
}

export async function pendingLandmarkCatalogs() {
  return (await database()).getAllAsync<{ country: string; points: number }>(`SELECT country,COUNT(*) AS points
    FROM poi_evidence WHERE country IS NOT NULL GROUP BY country ORDER BY points DESC,country`);
}

export async function landmarkVisits(ids: string[], scope: ExplorationScope) {
  if (!ids.length) return new Map<string, LandmarkVisit>();
  const keys = [...new Set(ids.flatMap((id) => equivalents(id, landmarkManifest.equivalences)))];
  const rows = await (await database(scope)).getAllAsync<LandmarkVisit>(
    'SELECT * FROM poi_visits WHERE place IN (SELECT value FROM json_each(?)) ORDER BY last_at,place', JSON.stringify(keys));
  const visits = new Map<string, LandmarkVisit>();
  for (const visit of rows) {
    const key = currentCatalogId(visit.place, landmarkManifest.equivalences);
    const old = visits.get(key);
    visits.set(key, old ? { ...visit, first_at: Math.min(old.first_at, visit.first_at) } : visit);
  }
  return visits;
}

export async function countryVisitKeys(country: string, scope: ExplorationScope) {
  const rows = await (await database(scope)).getAllAsync<{ place: string }>(`SELECT place FROM poi_visits
    WHERE place LIKE ? OR EXISTS (SELECT 1 FROM json_each(territories) WHERE value=? OR value LIKE ?)`,
  `place:${country}:%`, `country:${country}`, `%:${country}:%`);
  return [...new Set(rows.flatMap(({ place }) => equivalents(place, landmarkManifest.equivalences)))];
}

export async function recentLandmarkEvents(scope: ExplorationScope) {
  if (scope !== 'real') return [];
  return (await database()).getAllAsync<LandmarkVisit & { discovered_at: number; shown: number }>(`SELECT v.*,e.discovered_at,
    CASE WHEN p.announced=1 OR p.reviewed>0 THEN 1 ELSE e.shown END AS shown
    FROM poi_events e JOIN poi_visits v ON v.place=e.place
    LEFT JOIN discovery_presentations p ON p.id='place:'||e.place
    ORDER BY e.discovered_at DESC,e.place LIMIT 24`);
}

export function markLandmarkEventSeen(place: string) {
  return write(async (db) => {
    await db.runAsync('UPDATE poi_events SET shown=1 WHERE place=?', place);
    await db.runAsync('UPDATE discovery_presentations SET reviewed=1 WHERE id=? AND reviewed=0', `place:${place}`);
  });
}
