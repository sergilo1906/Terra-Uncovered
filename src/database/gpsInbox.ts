// La cua és la frontera entre el GPS natiu i l'exploració. El sensor pot continuar sense pantalla ni viatge obert.
import type { SQLiteDatabase } from 'expo-sqlite';
import { recordBetaGpsIssue } from '../services/betaMetrics';
import { MAX_SIGNAL_GAP_MS } from '../exploration/config';
import { usableFix } from '../location/fixes';
import { expeditionGapMs, expeditionIdleMs, travelEvidence, type MotionState } from '../location/trackingPolicy';
import type { ExplorationScope, Fix, GpsPower, TrackingMode, TrackingProfile, Trip } from '../types/exploration';
import { database, write } from './database';
import { applyFixes, closeTrip, insertTrip, tripColumns } from './explorationRepository';

type Runtime = { enabled_at: number; paused: number; last_received: number | null; last_valid: number | null;
  last_processed: number | null; accuracy: number | null; motion: string; idle_since: number | null; error: string | null; pending: number };
type InboxFix = Fix & { trip_id: number | null; mode: TrackingMode; profile: TrackingProfile };
type ActivitySnapshot = Omit<Runtime, 'motion'> & { motion: MotionState; automatic: boolean; profile: TrackingProfile; power: GpsPower };
export const gpsBatchSize = 16;
const stationarySampleMs = 8_000;

async function settings(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ key: string; value: string }>(`SELECT key,value FROM preferences
    WHERE key IN ('automaticExploration','trackingProfile','gpsPower')`);
  const values = Object.fromEntries(rows.map(({ key, value }) => [key, value]));
  const profile: TrackingProfile = values.trackingProfile === 'battery' || values.trackingProfile === 'foreground' ? values.trackingProfile : 'background';
  const power: GpsPower = values.gpsPower === 'high' || values.gpsPower === 'saving' ? values.gpsPower : profile === 'battery' ? 'saving' : 'balanced';
  return { automatic: values.automaticExploration === 'true', profile, power };
}

function runtime(db: SQLiteDatabase) {
  return db.getFirstAsync<Runtime>('SELECT * FROM gps_runtime WHERE id=1').then((row) => {
    if (!row) throw new Error('Missing GPS state.');
    return row;
  });
}

export async function gpsSnapshot(scope: ExplorationScope = 'real'): Promise<ActivitySnapshot> {
  const db = await database(scope);
  const [control, configured] = await Promise.all([runtime(db), settings(db)]);
  const state = JSON.parse(control.motion) as MotionState;
  return { ...control, ...configured, motion: { ...state, mode: state.mode ?? 'normal' } };
}

export function saveGpsIssue(issue: string | null, scope: ExplorationScope = 'real') {
  return write((db) => db.runAsync('UPDATE gps_runtime SET error=? WHERE id=1 AND error IS NOT ?', issue, issue), scope)
    .then(async (result) => {
      if (scope === 'real' && result.changes) await recordBetaGpsIssue(issue);
      return result;
    });
}

export function setAutomaticCapture(enabled: boolean, scope: ExplorationScope = 'real') {
  return write(async (db) => {
    await db.runAsync(`INSERT OR REPLACE INTO preferences VALUES('automaticExploration',?)`, String(enabled));
    await db.runAsync(`UPDATE gps_runtime SET enabled_at=?,paused=0,idle_since=NULL,motion='{}',error=NULL WHERE id=1`, Date.now());
  }, scope);
}

export function setGpsPaused(paused: boolean, scope: ExplorationScope = 'real') {
  return write((db) => db.runAsync(`UPDATE gps_runtime SET paused=?,enabled_at=CASE WHEN ?=0 THEN ? ELSE enabled_at END,
    error=NULL WHERE id=1`, Number(paused), Number(paused), Date.now()), scope);
}

// Tanquem l'expedició sota el mateix bloqueig que protegeix la cua d'ubicacions.
export function finishWithAutomaticCapture(id: number, scope: ExplorationScope = 'real') {
  return write(async (db) => {
    const state = await runtime(db);
    if (state.pending) return false;
    const now = Date.now();
    await closeTrip(db, id, now);
    await db.runAsync("UPDATE gps_runtime SET idle_since=?,motion='{}' WHERE id=1", now);
    return true;
  }, scope);
}

export function queueGpsFixes(fixes: Fix[], mode: TrackingMode, receivedAt: number, tripId?: number, scope: ExplorationScope = 'real') {
  return write(async (db) => {
    const [config, control, active] = await Promise.all([settings(db), runtime(db),
      db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE ended_at IS NULL`)]);
    if (control.paused || active?.pausedAt != null || (tripId !== undefined && tripId !== active?.id)) return false;
    const automatic = config.automatic && (!active || !!active.automatic);
    const profile = active?.profile ?? config.profile;
    if ((!active && !automatic) || mode !== (profile === 'foreground' ? 'foreground' : 'background')) return false;
    const since = automatic ? Math.max(control.enabled_at, control.idle_since ?? 0, active?.recordingSince ?? 0) : active!.recordingSince;
    const incoming = fixes.filter(({ timestamp }) => timestamp >= since && timestamp > (control.last_processed ?? -1)).sort((a, b) => a.timestamp - b.timestamp);
    if (!incoming.length) return false;
    const accuracy = incoming.at(-1)!.accuracy;
    const safe = (value?: number | null) => Number.isFinite(value) ? value ?? null : null;
    await db.runAsync('UPDATE gps_runtime SET last_received=?,accuracy=? WHERE id=1', receivedAt, safe(accuracy));
    // Inserim en bloc: els lots de Task Manager poden ser llargs, però cada sentència té un nombre limitat de paràmetres.
    const accepted = incoming.filter(usableFix);
    for (let index = 0; index < accepted.length; index += 60) {
      const values = accepted.slice(index, index + 60).map((fix) => [fix.timestamp, automatic ? null : active!.id,
        mode, profile, fix.latitude, fix.longitude, fix.accuracy, safe(fix.speed), safe(fix.altitude), safe(fix.altitudeAccuracy)]);
      await db.runAsync(`INSERT OR IGNORE INTO gps_inbox VALUES ${values.map(() => '(?,?,?,?,?,?,?,?,?,?)').join(',')}`, ...values.flat());
    }
    return accepted.length > 0;
  }, scope);
}

export function processGpsPage(scope: ExplorationScope = 'real', measureBeta = false) {
  return write(async (db) => {
    const fixes = await db.getAllAsync<InboxFix>(`SELECT timestamp,trip_id,mode,profile,latitude,longitude,accuracy,speed,altitude,
      altitude_accuracy AS altitudeAccuracy FROM gps_inbox ORDER BY timestamp LIMIT ?`, gpsBatchSize);
    if (!fixes.length) return null;
    const state = await runtime(db);
    let motion = { mode: 'normal', ...JSON.parse(state.motion) } as MotionState;
    let idleSince = state.idle_since;
    let lastValid = state.last_valid;
    let current = await db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE ended_at IS NULL`);
    const strokes: NonNullable<Awaited<ReturnType<typeof applyFixes>>>['strokes'] = [];
    let changedPlaces = false;
    let journalChanged = false;
    const activity: { at: number; cells: number; moving: boolean }[] = [];
    let group: { trip: number; mode: TrackingMode; fixes: Fix[] } | undefined;

    async function flush() {
      if (!group) return;
      const saved = await applyFixes(db, group.fixes, group.mode, group.trip, true, true);
      if (saved) {
        strokes.push(...saved.strokes);
        changedPlaces ||= saved.queuedPlaces;
        lastValid = saved.fix.timestamp;
        // Només els trams confirmats poden comptar com a moviment per a la beta.
        if (measureBeta) activity.push({ at: lastValid, cells: saved.newCells.length, moving: saved.strokes.some(({ from }) => !!from) });
      }
      group = undefined;
    }

    for (const fix of fixes) {
      const prior = motion.last;
      const evidence = travelEvidence(motion, fix);
      motion = evidence.motion;
      if (evidence.flight) {
        await flush();
        // Després d'un possible vol obliguem el següent punt terrestre a iniciar un tram independent.
        if (prior && prior.timestamp <= (lastValid ?? -1)) await db.runAsync(`UPDATE trips SET anchor_lat=NULL,anchor_lng=NULL,anchor_accuracy=NULL,
          footprint='[]',segment=segment+1 WHERE id=? AND anchor_lat IS NOT NULL`, fix.trip_id ?? current?.id ?? -1);
        continue;
      }
      const lastWritten = group?.fixes.at(-1)?.timestamp ?? lastValid;
      const redundantRest = motion.mode === 'resting' && motion.quietSince !== undefined && lastWritten !== null &&
        fix.timestamp - lastWritten < stationarySampleMs;
      if (fix.trip_id !== null) {
        // En repòs deixem una mostra prou sovint per a les visites, sense tornar a desar cada lectura repetida.
        if (redundantRest) continue;
        if (group?.trip !== fix.trip_id) await flush();
        (group ??= { trip: fix.trip_id, mode: fix.mode, fixes: [] }).fixes.push(fix);
        continue;
      }
      if (current && !current.automatic) continue;
      const quietFor = motion.quietSince !== undefined ? fix.timestamp - motion.quietSince : 0;
      const longGap = prior && fix.timestamp - prior.timestamp >= expeditionGapMs;
      if (current && (quietFor >= expeditionIdleMs || longGap)) {
        await flush();
        await closeTrip(db, current.id, prior?.timestamp ?? fix.timestamp);
        journalChanged = true;
        idleSince = fix.timestamp;
        current = null;
      }
      const moving = !!motion.candidate && motion.candidate !== 'stationary' &&
        (motion.observations ?? 0) >= 2 && motion.candidateSince !== undefined && fix.timestamp - motion.candidateSince >= 4_000;
      if (!current && idleSince !== null && !moving) {
        lastValid = fix.timestamp;
        continue;
      }
      if (!current) {
        await flush();
        const start = idleSince !== null && prior && fix.timestamp - prior.timestamp <= MAX_SIGNAL_GAP_MS ? prior : fix;
        const id = await insertTrip(db, fix.profile, start.timestamp, true);
        current = await db.getFirstAsync<Trip>(`SELECT ${tripColumns} FROM trips WHERE id=?`, id);
        journalChanged = true;
        idleSince = null;
        group = { trip: id, mode: fix.mode, fixes: start === fix ? [] : [start] };
      } else if (redundantRest) continue;
      (group ??= { trip: current!.id, mode: fix.mode, fixes: [] }).fixes.push(fix);
    }
    await flush();
    const last = fixes.at(-1)!.timestamp;
    await db.runAsync('DELETE FROM gps_inbox WHERE timestamp<=?', last);
    await db.runAsync(`UPDATE gps_runtime SET last_valid=?,last_processed=?,motion=?,idle_since=?,error=NULL WHERE id=1`,
      lastValid, last, JSON.stringify(motion), idleSince);
    return { strokes, changedPlaces, journalChanged, activity, more: fixes.length === gpsBatchSize };
  }, scope);
}
