// Desa els viatges i transforma cada lot de posicions vàlides en visites, distància i cel·les.
import type { SQLiteDatabase } from 'expo-sqlite';
import { exploreFix } from '../exploration/engine';
import type { SavedStroke } from '../exploration/territory';
import { BATTERY_SIGNAL_GAP_MS, MAX_SIGNAL_GAP_MS } from '../exploration/config';
import { placeSampling } from '../landmarks/rules';
import type { ExplorationScope, Fix, ProgressStats, TrackingMode, TrackingProfile, Trip } from '../types/exploration';
import { dayKey } from '../utils/calendar';
import { spatialKey } from '../utils/spatialTiles';
import { progressQuery, saveEarnedAchievements } from './achievements';
import { keepLegacyCoverage, saveCellVisits, type PendingVisit } from './cellVisits';
import { DailyTotals } from './daily';
import { database, withFreshDatabase, write } from './database';
import { resetDiscoveryReview } from './discoveryPresentations';
import { PlaceVisits } from './visits';
import { readSnapshot } from './transaction';

export function saveLandmarkObservation(db: SQLiteDatabase, tripId: number, session: number, fix: Fix) {
  const finite = (value: number | null | undefined) => Number.isFinite(value) ? value ?? null : null;
  return db.runAsync(`INSERT OR IGNORE INTO poi_evidence VALUES (?,?,?,?,?,?,?,?,?,NULL)`,
    tripId, fix.timestamp, session, fix.latitude, fix.longitude, fix.accuracy,
    finite(fix.speed), finite(fix.altitude), finite(fix.altitudeAccuracy));
}

export function saveGeographicPresence(db: SQLiteDatabase, fix: Fix) {
  return db.runAsync(`INSERT OR IGNORE INTO geography_pending(trip_id,timestamp,latitude,longitude,accuracy)
    VALUES(0,?,?,?,?)`, fix.timestamp, fix.latitude, fix.longitude, fix.accuracy);
}

// La primera posició confirmada pot obrir una petjada sense crear una ruta ni sumar metres.
async function saveInitialFootprint(db: SQLiteDatabase, fix: Fix) {
  const stats = await db.getFirstAsync<{ cells: number }>('SELECT cells FROM statistics WHERE id=1');
  if (!stats || stats.cells > 0) return;
  const discovery = exploreFix(null, fix);
  if (!discovery?.stroke || !discovery.cells.length) return;
  const stroke = { ...discovery.stroke, tripId: 0, timestamp: fix.timestamp };
  const pending = new Map<string, PendingVisit>(discovery.cells.map((id) =>
    [id, { first: fix.timestamp, last: fix.timestamp, entries: 1, discover: true }]));
  const daily = new DailyTotals();
  daily.recordFix(fix.timestamp, null, 0, 0);
  const { newCells } = await saveCellVisits(db, pending, daily);
  await db.runAsync('INSERT INTO territory_strokes VALUES (0,?,?,?,?,NULL,NULL,?)',
    fix.timestamp, fix.latitude, fix.longitude, stroke.radius, spatialKey(fix));
  await daily.save(db);
  await saveEarnedAchievements(db, fix.timestamp);
  return { stroke, cells: newCells.length };
}

export async function saveIdlePresence(db: SQLiteDatabase, fix: Fix) {
  await saveGeographicPresence(db, fix);
  const visits = new PlaceVisits();
  const changed = await visits.record(db, fix, fix.timestamp, 0);
  await visits.save(db);
  const footprint = await saveInitialFootprint(db, fix);
  if (changed && !footprint) await saveEarnedAchievements(db, fix.timestamp);
  return footprint;
}

export const tripColumns = `id, title, started_at AS startedAt, ended_at AS endedAt, automatic,
  mode, profile, paused_at AS pausedAt, recording_since AS recordingSince, task_error_at AS taskErrorAt,
  meters, new_cells AS newCells, new_area AS newArea, area_cells AS areaCells, duration_ms AS durationMs, notes`;

interface CurrentTrip extends Trip {
  lastLatitude: number | null;
  lastLongitude: number;
  lastAccuracy: number | null;
  lastTime: number | null;
  anchorLatitude: number | null;
  anchorLongitude: number;
  anchorAccuracy: number | null;
  footprint: string;
  segment: number;
  landmarkSampledAt: number | null;
}

type RouteCursor = Pick<CurrentTrip, 'lastLatitude' | 'lastLongitude' | 'lastAccuracy' | 'lastTime' |
  'anchorLatitude' | 'anchorLongitude' | 'anchorAccuracy' | 'footprint' | 'segment' | 'landmarkSampledAt'>;

export async function activeTrip(scope: ExplorationScope = 'real') {
  return withFreshDatabase((db) => db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE ended_at IS NULL`), scope);
}

export async function getFinishedTrip(id: number, scope: ExplorationScope) {
  return withFreshDatabase((db) => db.getFirstAsync<Trip>(
    `SELECT ${tripColumns} FROM trips WHERE id = ? AND ended_at IS NOT NULL`, id), scope);
}

export function createTrip(profile: TrackingProfile, scope: ExplorationScope = 'real') {
  return write((db) => insertTrip(db, profile, Date.now()), scope);
}

export async function insertTrip(db: SQLiteDatabase, profile: TrackingProfile, start: number, automatic = false) {
  const result = await db.runAsync(`INSERT INTO trips (id, started_at, recording_since, mode, profile, automatic)
    VALUES ((SELECT COALESCE(MAX(id), 0) + 1 FROM expedition_archive), ?, ?, ?, ?, ?)`,
  start, start, profile === 'foreground' ? 'foreground' : 'background', profile, Number(automatic));
  return result.lastInsertRowId;
}

export function readExplorationProgress(scope: ExplorationScope) {
  return withFreshDatabase((connection) => readSnapshot(connection, async (db) => {
    const trip = await db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE ended_at IS NULL`);
    const stats = await db.getFirstAsync<ProgressStats>(progressQuery);
    if (!stats) throw new Error('Missing exploration statistics.');
    const fix = await db.getFirstAsync<Fix>(latestFixQuery);
    const badges = await db.getAllAsync<{ id: string }>('SELECT id FROM achievements');
    return { trip, stats, fix, unlockedBadges: badges.map(({ id }) => id) };
  }), scope);
}

export async function latestRecordedFix(scope: ExplorationScope) {
  return (await database(scope)).getFirstAsync<Fix>(latestFixQuery);
}

export type JournalCursor = Pick<Trip, 'id' | 'startedAt'>;
export type JournalTrip = Trip & { countryEn: string | null; countryEs: string | null; countryCount: number };
const journalPageSize = 24;

export async function readJournalPage(scope: ExplorationScope, country: string, range?: [number, number], cursor?: JournalCursor) {
  const clauses: string[] = [];
  const args: (number | string)[] = [];
  if (range) {
    clauses.push('started_at >= ? AND started_at < ?');
    args.push(...range);
  }
  if (country) {
    clauses.push("EXISTS (SELECT 1 FROM place_visits WHERE kind = 'country' AND place_id = ? AND trip_id = trips.id)");
    args.push(country);
  }
  if (cursor) {
    clauses.push('(started_at, id) < (?, ?)');
    args.push(cursor.startedAt, cursor.id);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await withFreshDatabase((db) => db.getAllAsync<JournalTrip>(`WITH page AS (
    SELECT ${tripColumns} FROM trips ${where} ORDER BY started_at DESC, id DESC LIMIT ?
  ), countries AS (
    SELECT v.trip_id, v.place_id, MIN(v.first_at) AS first, p.name_en, p.name_es
    FROM page JOIN place_visits v ON v.trip_id=page.id AND v.kind='country'
    JOIN visited_places p ON p.kind=v.kind AND p.id=v.place_id
    GROUP BY v.trip_id,v.place_id
  ), ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY trip_id ORDER BY first,place_id) AS position,
      COUNT(*) OVER (PARTITION BY trip_id) AS total FROM countries
  )
  SELECT page.*, ranked.name_en AS countryEn, ranked.name_es AS countryEs, COALESCE(ranked.total,0) AS countryCount
  FROM page LEFT JOIN ranked ON trip_id=page.id AND position=1 ORDER BY startedAt DESC, id DESC`, ...args, journalPageSize + 1), scope);
  return { trips: rows.slice(0, journalPageSize), hasNext: rows.length > journalPageSize };
}

export function finishTrip(id: number, scope: ExplorationScope = 'real') {
  return write((db) => closeTrip(db, id, Date.now()), scope);
}

export async function closeTrip(db: SQLiteDatabase, id: number, time: number) {
  await db.runAsync('UPDATE trips SET ended_at = MAX(?, COALESCE(last_time, started_at)) WHERE id = ? AND ended_at IS NULL', time, id);
  await saveEarnedAchievements(db, time);
}

export function pauseTrip(id: number) {
  return write((db) => pauseEntry(db, id));
}

export function resumeTrip(id: number, profile: TrackingProfile) {
  return write((db) => resumeEntry(db, id, profile));
}

export function pauseEntry(db: SQLiteDatabase, id: number) {
  return db.runAsync(`UPDATE trips SET paused_at = ?, task_error_at = NULL WHERE id = ? AND ended_at IS NULL AND paused_at IS NULL`, Date.now(), id);
}

export function resumeEntry(db: SQLiteDatabase, id: number, profile: TrackingProfile) {
  return db.runAsync(`
    UPDATE trips SET paused_at = NULL, recording_since = MAX(?, COALESCE(last_time + 1, 0)),
      task_error_at = NULL, mode = ?, profile = ?, segment = segment + 1,
      anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL, footprint = '[]'
    WHERE id = ? AND ended_at IS NULL AND paused_at IS NOT NULL`,
  Date.now(), profile === 'foreground' ? 'foreground' : 'background', profile, id);
}

export function beginForegroundSegment(id: number) {
  return write((db) => db.runAsync(`UPDATE trips SET anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL,
    footprint = '[]', segment = segment + 1
    WHERE id = ? AND ended_at IS NULL AND paused_at IS NULL AND mode = 'foreground' AND anchor_lat IS NOT NULL`, id));
}

export function markBackgroundTaskError(pause = false) {
  const now = Date.now();
  return write((db) => db.runAsync(`UPDATE trips SET task_error_at = ?, paused_at = ?
    WHERE ended_at IS NULL AND paused_at IS NULL AND mode = 'background'`, now, pause ? now : null));
}

export async function eraseProgress(scope: ExplorationScope, includePreferences = false) {
  // Esborrar el progrés deixa els marcadors i els objectius; el reinici de privadesa també els elimina.
  const erased = await write(async (db) => {
    const open = await db.getFirstAsync<{ id: number }>('SELECT id FROM trips WHERE ended_at IS NULL');
    if (open && !includePreferences) return false;
    await db.execAsync(`PRAGMA secure_delete = ON;
      DELETE FROM gps_inbox; DELETE FROM gps_notices; DELETE FROM gps_diagnostics;
      INSERT INTO gps_diagnostics(id) VALUES(1);
      UPDATE gps_runtime SET enabled_at=0, paused=0, last_received=NULL, last_valid=NULL, last_processed=NULL,
        accuracy=NULL, motion='{}', detached_path='{}', idle_since=NULL, error=NULL, notice_at=0 WHERE id=1;
      DELETE FROM route_points; DELETE FROM territory_strokes; DELETE FROM cells; DELETE FROM trips;
      DELETE FROM achievements; DELETE FROM expedition_archive;
      DELETE FROM daily_exploration; DELETE FROM place_visits; DELETE FROM visited_places;
      DELETE FROM geography_pending; DELETE FROM geography_visits;
      DELETE FROM poi_evidence; DELETE FROM poi_candidates; DELETE FROM poi_events; DELETE FROM poi_visits;
      DELETE FROM unlock_lines; DELETE FROM unlock_totals; DELETE FROM unlock_dirty; DELETE FROM unlock_awards;
      UPDATE unlock_distance SET trip=0, timestamp=0, millimeters=0 WHERE id=1;
      UPDATE statistics SET cells = 0, area = 0, meters = 0, trips = 0, longest = 0 WHERE id = 1`);
    await db.execAsync('DELETE FROM discovery_presentations');
    await resetDiscoveryReview(db);
    if (includePreferences) await db.execAsync('DELETE FROM preferences; DELETE FROM personal_goals; DELETE FROM markers');
    return true;
  }, scope);
  if (erased) await (await database(scope)).execAsync('PRAGMA wal_checkpoint(TRUNCATE)').catch(() => undefined);
  return erased;
}

export function recordFixes(
  fixes: Fix[], mode: TrackingMode, tripId?: number, scope: ExplorationScope = 'real', observePlaces = false,
) {
  return write((db) => applyFixes(db, fixes, mode, tripId, observePlaces && (scope === 'real' || __DEV__)), scope);
}

export async function applyFixes(
  db: SQLiteDatabase, fixes: Fix[], mode: TrackingMode, tripId?: number, observePlaces = true, queued = false, journalPaused = false,
) {
  // Les cel·les, la ruta i els totals queden desats junts. Una fallada desfà el lot sencer.
    const trip = await db.getFirstAsync<CurrentTrip>(`
      SELECT ${tripColumns}, last_lat AS lastLatitude, last_lng AS lastLongitude,
        last_accuracy AS lastAccuracy, last_time AS lastTime, footprint, segment,
        anchor_lat AS anchorLatitude, anchor_lng AS anchorLongitude, anchor_accuracy AS anchorAccuracy,
        poi_sampled_at AS landmarkSampledAt
      FROM trips WHERE ${queued && tripId !== undefined ? 'id = ?' : 'ended_at IS NULL'}
    `, ...(queued && tripId !== undefined ? [tripId] : []));
    if (!trip || (!queued && trip.pausedAt !== null) || trip.mode !== mode || (tripId !== undefined && tripId !== trip.id)) return null;
    if (journalPaused && trip.pausedAt === null) return null;

    // Una expedició pausada pot deixar la captura automàtica activa. El seu traçat segueix en un cursor separat.
    const cursor: RouteCursor = journalPaused
      ? { lastLatitude: null, lastLongitude: 0, lastAccuracy: null, lastTime: null,
        anchorLatitude: null, anchorLongitude: 0, anchorAccuracy: null, footprint: '[]', segment: 0, landmarkSampledAt: null,
        ...JSON.parse((await db.getFirstAsync<{ detached_path: string }>('SELECT detached_path FROM gps_runtime WHERE id=1'))!.detached_path) }
      : trip;
    const recordingSince = journalPaused ? trip.pausedAt! : trip.recordingSince;

    // «previous» és l'última mostra acceptada. L'ancoratge és l'últim punt que va obrir una petjada al mapa.
    let previous: Fix | null = cursor.lastLatitude === null || cursor.anchorLatitude === null || cursor.lastTime === null || cursor.lastTime < recordingSince ? null : {
      latitude: cursor.lastLatitude,
      longitude: cursor.lastLongitude,
      accuracy: cursor.lastAccuracy,
      timestamp: cursor.lastTime,
    };
    let anchor: Fix | null = cursor.anchorLatitude === null ? null : {
      latitude: cursor.anchorLatitude,
      longitude: cursor.anchorLongitude,
      accuracy: cursor.anchorAccuracy,
      timestamp: cursor.lastTime ?? recordingSince,
    };
    let footprint = new Set<string>(JSON.parse(cursor.footprint));
    const previousFootprint = footprint;
    let accepted: Fix | null = null;
    const strokes: SavedStroke[] = [];
    const pending = new Map<string, PendingVisit>();
    const daily = new DailyTotals();
    const visits = new PlaceVisits();
    const maxGap = trip.profile === 'battery' ? BATTERY_SIGNAL_GAP_MS : MAX_SIGNAL_GAP_MS;
    let meters = 0;
    let durationMs = 0;
    let newDay = false;
    let newPlace = false;
    let segment = cursor.segment;
    let landmarkSampledAt = cursor.landmarkSampledAt;
    let queuedPlaces = false;

    function note(id: string, timestamp: number, entering: boolean, discover = false) {
      const visit = pending.get(id) ?? { first: timestamp, last: timestamp, entries: 0, discover };
      visit.discover ||= discover;
      visit.last = timestamp;
      visit.entries += Number(entering);
      pending.set(id, visit);
    }

    const sorted = [...fixes].sort((a, b) => a.timestamp - b.timestamp);
    for (const fix of sorted) {
      if (fix.timestamp > Math.min(journalPaused ? Infinity : trip.pausedAt ?? Infinity, trip.endedAt ?? Infinity)) continue;
      // En obrir un tram nou es perd l'ancoratge, però la darrera marca de temps continua sent vàlida.
      if (fix.timestamp < recordingSince || fix.timestamp <= (cursor.lastTime ?? -1)) continue;
      const discovery = exploreFix(anchor, fix, previous, maxGap);
      if (!discovery) continue;
      // Les visites necessiten mostres encara que l'usuari estigui quiet i no afegeixi cap punt de ruta.
      if (observePlaces && fix.timestamp - (landmarkSampledAt ?? -Infinity) >= placeSampling.intervalMs) {
        await saveLandmarkObservation(db, journalPaused ? 0 : trip.id, recordingSince, fix);
        landmarkSampledAt = fix.timestamp;
        queuedPlaces = true;
      }
      const elapsed = previous ? fix.timestamp - previous.timestamp : 0;
      const gap = !!anchor && !!discovery.stroke && !discovery.stroke.from;
      const duration = !gap && elapsed <= maxGap ? elapsed : 0;
      durationMs += duration;
      daily.recordFix(fix.timestamp, previous?.timestamp ?? null, discovery.meters, duration);
      newDay ||= !previous || dayKey(fix.timestamp) !== dayKey(previous.timestamp);
      if (discovery.footprint && discovery.stroke) {
        if (gap) segment++;
        const foundPlace = await visits.record(db, fix, fix.timestamp, journalPaused ? 0 : trip.id);
        newPlace ||= foundPlace;
        const stroke = { ...discovery.stroke, tripId: trip.id, timestamp: fix.timestamp };
        const physical = [stroke.radius, stroke.from?.latitude ?? null, stroke.from?.longitude ?? null, spatialKey(stroke.to)];
        if (journalPaused) {
          // Conservem la petjada permanent i el seu ordre per als desbloquejos, sense afegir-la a la ruta del diari.
          await db.runAsync('INSERT INTO territory_strokes VALUES (?,?,?,?,?,?,?,?)',
            trip.id, fix.timestamp, fix.latitude, fix.longitude, ...physical);
          await saveGeographicPresence(db, fix);
        } else {
          await db.runAsync(`INSERT INTO route_points
            (trip_id, timestamp, latitude, longitude, accuracy, segment, discovery_radius, origin_lat, origin_lng, fog_key)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, trip.id, fix.timestamp, fix.latitude, fix.longitude, fix.accuracy, segment, ...physical);
        }
        strokes.push(stroke);
        for (const id of discovery.cells) note(id, fix.timestamp, !footprint.has(id), true);
        footprint = new Set(discovery.footprint);
        anchor = fix;
      } else {
        for (const id of footprint) note(id, fix.timestamp, false);
        if (elapsed && previous && dayKey(fix.timestamp) !== dayKey(previous.timestamp)) {
          newPlace = (await visits.record(db, fix, fix.timestamp, journalPaused ? 0 : trip.id)) || newPlace;
        }
      }
      meters += discovery.meters;
      accepted = fix;
      previous = fix;
    }
    if (!accepted) return null;

    // La clau H3 és única. Només una inserció nova suma superfície descoberta i experiència.
    await keepLegacyCoverage(db, pending, previousFootprint);
    const { newCells, newArea } = await saveCellVisits(db, pending, daily);
    if (journalPaused) {
      const path: RouteCursor = {
        lastLatitude: accepted.latitude, lastLongitude: accepted.longitude, lastAccuracy: accepted.accuracy, lastTime: accepted.timestamp,
        anchorLatitude: anchor?.latitude ?? null, anchorLongitude: anchor?.longitude ?? 0, anchorAccuracy: anchor?.accuracy ?? null,
        footprint: JSON.stringify([...footprint]), segment, landmarkSampledAt,
      };
      await db.runAsync('UPDATE gps_runtime SET detached_path=? WHERE id=1', JSON.stringify(path));
      if (meters > 0) await db.runAsync('UPDATE statistics SET meters=meters+? WHERE id=1', meters);
    } else await db.runAsync(`
      UPDATE trips SET meters = meters + ?, new_cells = new_cells + ?, new_area = new_area + ?,
        area_cells = area_cells + ?, duration_ms = duration_ms + ?,
        last_lat = ?, last_lng = ?, last_accuracy = ?, last_time = ?,
        anchor_lat = ?, anchor_lng = ?, anchor_accuracy = ?, footprint = ?, segment = ?, poi_sampled_at = ?, task_error_at = NULL WHERE id = ?
    `, meters, newCells.length, newArea, newCells.length, durationMs, accepted.latitude, accepted.longitude, accepted.accuracy, accepted.timestamp,
    anchor?.latitude ?? null, anchor?.longitude ?? null, anchor?.accuracy ?? null, JSON.stringify([...footprint]), segment, landmarkSampledAt, trip.id);
    await daily.save(db);
    await visits.save(db);
    if (newCells.length || meters > 0 || newDay || newPlace) await saveEarnedAchievements(db, accepted.timestamp);
    return { fix: accepted, newCells, strokes, queuedPlaces };
}

const latestFixQuery = `SELECT last_lat AS latitude, last_lng AS longitude, last_accuracy AS accuracy, last_time AS timestamp
  FROM trips WHERE last_time IS NOT NULL ORDER BY last_time DESC LIMIT 1`;
