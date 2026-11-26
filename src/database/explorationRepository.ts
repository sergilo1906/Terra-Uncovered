// Desa els viatges i transforma cada lot de posicions vàlides en visites, distància i cel·les.
import { exploreFix } from '../exploration/engine';
import { BATTERY_SIGNAL_GAP_MS, EXPLORATION_RADIUS_METERS, MAX_SIGNAL_GAP_MS } from '../exploration/config';
import type { ExplorationScope, Fix, TrackingMode, TrackingProfile, Trip } from '../types/exploration';
import { dayKey } from '../utils/calendar';
import type { SpatialTile } from '../utils/spatialTiles';
import { saveEarnedAchievements } from './achievements';
import { saveCellVisits, type PendingVisit } from './cellVisits';
import { DailyTotals } from './daily';
import { database, write } from './database';
import { readCellsForTile } from './fogCells';
import { PlaceVisits } from './visits';

const tripColumns = `id, title, started_at AS startedAt, ended_at AS endedAt,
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
}

export async function activeTrip(scope: ExplorationScope = 'real') {
  const db = await database(scope);
  return db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE ended_at IS NULL`);
}

export async function listTrips(scope: ExplorationScope = 'real') {
  const db = await database(scope);
  return db.getAllAsync<Trip>(`SELECT ${tripColumns} FROM trips ORDER BY started_at DESC, id DESC`);
}

export async function getUnlockedBadges(scope: ExplorationScope) {
  const db = await database(scope);
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM achievements');
  return rows.map(({ id }) => id);
}

export function createTrip(profile: TrackingProfile, scope: ExplorationScope = 'real') {
  const now = Date.now();
  return write(async (db) => {
    const result = await db.runAsync('INSERT INTO trips (started_at, recording_since, mode, profile) VALUES (?, ?, ?, ?)',
      now, now, profile === 'foreground' ? 'foreground' : 'background', profile);
    return result.lastInsertRowId;
  }, scope);
}

export function finishTrip(id: number, scope: ExplorationScope = 'real') {
  return write(async (db) => {
    const now = Date.now();
    await db.runAsync('UPDATE trips SET ended_at = MAX(?, COALESCE(last_time, started_at)) WHERE id = ? AND ended_at IS NULL', now, id);
    await saveEarnedAchievements(db, now);
  }, scope);
}

export function pauseTrip(id: number) {
  return write((db) => db.runAsync(
    `UPDATE trips SET paused_at = ?, task_error_at = NULL WHERE id = ? AND ended_at IS NULL AND paused_at IS NULL`, Date.now(), id,
  ));
}

export function resumeTrip(id: number, profile: TrackingProfile) {
  return write((db) => db.runAsync(`
    UPDATE trips SET paused_at = NULL, recording_since = MAX(?, COALESCE(last_time + 1, 0)),
      task_error_at = NULL, mode = ?, profile = ?, segment = segment + 1,
      anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL, footprint = '[]'
    WHERE id = ? AND ended_at IS NULL AND paused_at IS NOT NULL`,
  Date.now(), profile === 'foreground' ? 'foreground' : 'background', profile, id));
}

export function beginForegroundSegment(id: number) {
  return write((db) => db.runAsync(`UPDATE trips SET anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL,
    footprint = '[]', segment = segment + 1
    WHERE id = ? AND ended_at IS NULL AND paused_at IS NULL AND mode = 'foreground' AND anchor_lat IS NOT NULL`, id));
}

export function markBackgroundTaskError() {
  return write((db) => db.runAsync(`UPDATE trips SET task_error_at = ?
    WHERE ended_at IS NULL AND paused_at IS NULL AND mode = 'background'`, Date.now()));
}

export async function eraseProgress(scope: ExplorationScope, includePreferences = false) {
  // Esborrar el progrés deixa els marcadors i els objectius; el reinici de privadesa també els elimina.
  const erased = await write(async (db) => {
    const open = await db.getFirstAsync<{ id: number }>('SELECT id FROM trips WHERE ended_at IS NULL');
    if (open && !includePreferences) return false;
    await db.execAsync(`PRAGMA secure_delete = ON;
      DELETE FROM route_points; DELETE FROM cells; DELETE FROM trips; DELETE FROM achievements;
      DELETE FROM daily_exploration; DELETE FROM visited_places;
      UPDATE statistics SET cells = 0, area = 0, meters = 0, trips = 0, longest = 0 WHERE id = 1`);
    if (includePreferences) await db.execAsync('DELETE FROM preferences; DELETE FROM personal_goals; DELETE FROM markers');
    return true;
  }, scope);
  if (erased) await (await database(scope)).execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  return erased;
}

export function recordFixes(
  fixes: Fix[], mode: TrackingMode, tripId?: number, scope: ExplorationScope = 'real', radius = EXPLORATION_RADIUS_METERS,
) {
  // Les cel·les, la ruta i els totals queden desats junts. Una fallada desfà el lot sencer.
  return write(async (db) => {
    const trip = await db.getFirstAsync<CurrentTrip>(`
      SELECT ${tripColumns}, last_lat AS lastLatitude, last_lng AS lastLongitude,
        last_accuracy AS lastAccuracy, last_time AS lastTime, footprint, segment,
        anchor_lat AS anchorLatitude, anchor_lng AS anchorLongitude, anchor_accuracy AS anchorAccuracy
      FROM trips WHERE ended_at IS NULL
    `);
    if (!trip || trip.pausedAt !== null || trip.mode !== mode || (tripId !== undefined && tripId !== trip.id)) return null;

    let previous: Fix | null = trip.lastLatitude === null || trip.anchorLatitude === null || trip.lastTime === null || trip.lastTime < trip.recordingSince ? null : {
      latitude: trip.lastLatitude,
      longitude: trip.lastLongitude,
      accuracy: trip.lastAccuracy,
      timestamp: trip.lastTime,
    };
    let anchor: Fix | null = trip.anchorLatitude === null ? null : {
      latitude: trip.anchorLatitude,
      longitude: trip.anchorLongitude,
      accuracy: trip.anchorAccuracy,
      timestamp: trip.lastTime ?? trip.recordingSince,
    };
    let footprint = new Set<string>(JSON.parse(trip.footprint));
    let accepted: Fix | null = null;
    const pending = new Map<string, PendingVisit>();
    const daily = new DailyTotals();
    const visits = new PlaceVisits();
    const maxGap = trip.profile === 'battery' ? BATTERY_SIGNAL_GAP_MS : MAX_SIGNAL_GAP_MS;
    let meters = 0;
    let durationMs = 0;
    let newDay = false;
    let newPlace = false;
    let segment = trip.segment;

    function note(id: string, timestamp: number, entering: boolean, discover = false) {
      const visit = pending.get(id) ?? { first: timestamp, last: timestamp, entries: 0, discover };
      visit.discover ||= discover;
      visit.last = timestamp;
      visit.entries += Number(entering);
      pending.set(id, visit);
    }

    const sorted = [...fixes].sort((a, b) => a.timestamp - b.timestamp);
    for (const fix of sorted) {
      // En obrir un tram nou es perd l'ancoratge, però la darrera marca de temps continua sent vàlida.
      if (fix.timestamp < trip.recordingSince || fix.timestamp <= (trip.lastTime ?? -1)) continue;
      const discovery = exploreFix(anchor, fix, previous, maxGap, radius);
      if (!discovery) continue;
      const elapsed = previous ? fix.timestamp - previous.timestamp : 0;
      const gap = !!anchor && !!discovery.footprint && discovery.meters === 0;
      const duration = !gap && elapsed <= maxGap ? elapsed : 0;
      durationMs += duration;
      daily.recordFix(fix.timestamp, previous?.timestamp ?? null, discovery.meters, duration);
      newDay ||= !previous || dayKey(fix.timestamp) !== dayKey(previous.timestamp);
      if (discovery.footprint) {
        if (gap) segment++;
        const foundPlace = await visits.record(db, fix, fix.timestamp);
        newPlace ||= foundPlace;
        await db.runAsync('INSERT INTO route_points (trip_id, timestamp, latitude, longitude, accuracy, segment) VALUES (?, ?, ?, ?, ?, ?)',
          trip.id, fix.timestamp, fix.latitude, fix.longitude, fix.accuracy, segment);
        for (const id of discovery.cells) note(id, fix.timestamp, !footprint.has(id), true);
        footprint = new Set(discovery.footprint);
        anchor = fix;
      } else {
        for (const id of footprint) note(id, fix.timestamp, false);
      }
      meters += discovery.meters;
      accepted = fix;
      previous = fix;
    }
    if (!accepted) return null;

    // La clau H3 és única. Només una inserció nova suma superfície descoberta i experiència.
    const { newCells, newArea } = await saveCellVisits(db, pending, daily);
    await db.runAsync(`
      UPDATE trips SET meters = meters + ?, new_cells = new_cells + ?, new_area = new_area + ?,
        area_cells = area_cells + ?, duration_ms = duration_ms + ?,
        last_lat = ?, last_lng = ?, last_accuracy = ?, last_time = ?,
        anchor_lat = ?, anchor_lng = ?, anchor_accuracy = ?, footprint = ?, segment = ?, task_error_at = NULL WHERE id = ?
    `, meters, newCells.length, newArea, newCells.length, durationMs, accepted.latitude, accepted.longitude, accepted.accuracy, accepted.timestamp,
    anchor?.latitude ?? null, anchor?.longitude ?? null, anchor?.accuracy ?? null, JSON.stringify([...footprint]), segment, trip.id);
    await daily.save(db);
    if (newCells.length || meters > 0 || newDay || newPlace) await saveEarnedAchievements(db, accepted.timestamp);
    return { fix: accepted, newCells };
  }, scope);
}

export async function latestFix(scope: ExplorationScope = 'real') {
  const db = await database(scope);
  return db.getFirstAsync<Fix>(`
    SELECT last_lat AS latitude, last_lng AS longitude, last_accuracy AS accuracy, last_time AS timestamp
    FROM trips WHERE last_time IS NOT NULL ORDER BY last_time DESC LIMIT 1
  `);
}

export async function getFogTileCells(tile: SpatialTile, scope: ExplorationScope, overview = false, cellLimit?: number) {
  return readCellsForTile(await database(scope), tile, overview, cellLimit);
}
