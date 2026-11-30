// Mesurem la beta amb comptadors diaris. La base personal i les còpies .terra queden fora d'aquest fitxer.
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { atomicWrite } from '../database/transaction';

const filename = 'terra-beta-metrics.db';
const dayMs = 86_400_000;
const lastDay = 30;
const retentionDays = [1, 7, 14, 30] as const;
const events = [
  'open', 'onboarding', 'precisePermission', 'automatic', 'received', 'fix', 'cells', 'movement', 'background',
  'landmarks', 'awards', 'gpsDisabled', 'foregroundDenied', 'backgroundDenied', 'trackingError', 'databaseError', 'mapError',
] as const;

type BetaEvent = typeof events[number];
export type BetaCounts = Partial<Record<BetaEvent, number>>;
export type BetaObservation = { at: number; counts: BetaCounts };
type BetaRow = { day: number; event: BetaEvent; count: number };
type Study = { started_at: number; version: string; build: string };

export const betaMetricsAvailable = !__DEV__ && Constants.expoConfig?.extra?.betaMetrics === true;
const version = Constants.expoConfig?.version ?? 'unknown';
const build = String((Platform.OS === 'android' ? Constants.expoConfig?.android?.versionCode : Constants.expoConfig?.ios?.buildNumber) ?? '');
let connection: Promise<SQLiteDatabase> | undefined;
let pending: Promise<unknown> = Promise.resolve();

function metricsFile() {
  return new File(Paths.document, 'SQLite', filename);
}

export function canRecordBeta() {
  try { return betaMetricsAvailable && metricsFile().exists; } catch { return false; }
}

function metricsDatabase() {
  connection ??= openDatabaseAsync(filename).then(async (db) => {
    try {
      await db.execAsync(`
        PRAGMA secure_delete=ON;
        PRAGMA busy_timeout=2500;
        CREATE TABLE IF NOT EXISTS beta_study (
          id INTEGER PRIMARY KEY CHECK(id=1), started_at INTEGER NOT NULL, version TEXT NOT NULL, build TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS beta_counts (
          day INTEGER NOT NULL CHECK(day BETWEEN 0 AND 30), event TEXT NOT NULL, count INTEGER NOT NULL,
          PRIMARY KEY(day,event)
        ) WITHOUT ROWID;
      `);
      return db;
    } catch (error) {
      await db.closeAsync().catch(() => undefined);
      throw error;
    }
  }).catch((error) => { connection = undefined; throw error; });
  return connection;
}

function queue<T>(task: () => Promise<T>) {
  const result = pending.then(task);
  pending = result.catch(() => undefined);
  return result;
}

export function enableBetaMetrics(now = Date.now()) {
  return queue(async () => {
    if (!betaMetricsAvailable) return;
    const db = await metricsDatabase();
    await atomicWrite(db, async () => {
      // La primera obertura només es compta des que la persona accepta participar.
      const { changes } = await db.runAsync('INSERT OR IGNORE INTO beta_study VALUES(1,?,?,?)', now, version, build);
      if (changes) await db.runAsync("INSERT INTO beta_counts VALUES(0,'open',1)");
    });
  });
}

export function eraseBetaMetrics() {
  return queue(async () => {
    // L'esborrat general també elimina les mètriques si es passa de la beta a una altra versió.
    if (!metricsFile().exists) return;
    await atomicWrite(await metricsDatabase(), (db) => db.execAsync('DELETE FROM beta_counts; DELETE FROM beta_study;'));
  });
}

export function recordBeta(counts: BetaCounts, at = Date.now()) {
  return recordBetaBatch([{ at, counts }]);
}

export function recordBetaBatch(observations: BetaObservation[]) {
  if (!canRecordBeta()) return Promise.resolve();
  // La llista tancada admet comptadors. Cap trucada pot desar text, identificadors o coordenades.
  const entries = observations.flatMap(({ at, counts }) => events.flatMap((event) => {
    const count = counts[event];
    return Number.isSafeInteger(at) && typeof count === 'number' && Number.isSafeInteger(count) && count > 0 ? [[at, event, count] as const] : [];
  }));
  if (!entries.length) return Promise.resolve();
  return queue(async () => {
    const db = await metricsDatabase();
    // Verifiquem el consentiment dins la mateixa escriptura perquè un lot pendent no sobrevisqui a l'esborrat.
    for (let offset = 0; offset < entries.length; offset += 150) {
      const batch = entries.slice(offset, offset + 150);
      await db.runAsync(`WITH event_counts(at,event,count) AS (VALUES ${batch.map(() => '(?,?,?)').join(',')})
        INSERT INTO beta_counts(day,event,count)
        SELECT CAST((at-started_at)/${dayMs} AS INTEGER) AS day,event,SUM(count) FROM beta_study,event_counts
        WHERE at>=started_at AND at<started_at+? AND version=? AND build=? GROUP BY day,event
        ON CONFLICT(day,event) DO UPDATE SET count=beta_counts.count+excluded.count`,
      ...batch.flat(), (lastDay + 1) * dayMs, version, build);
    }
  }).catch(() => undefined);
}

export function recordBetaGpsIssue(issue: string | null) {
  if (issue === 'gpsDisabled' || issue === 'foregroundDenied' || issue === 'backgroundDenied' || issue === 'trackingError') {
    return recordBeta({ [issue]: 1 });
  }
  return Promise.resolve();
}

// Un informe només conté la versió, la plataforma, totals i quatre fites relatives al consentiment.
function betaReport(rows: BetaRow[], study: Study, now: number) {
  const buildChanged = study.version !== version || study.build !== build;
  const completedDays = buildChanged ? null : Math.max(0, Math.min(lastDay + 1, Math.floor((now - study.started_at) / dayMs)));
  const total = (event: BetaEvent) => rows.reduce((sum, row) => row.event === event ? sum + row.count : sum, 0);
  const retention = retentionDays.map((day) => {
    if (completedDays === null || day >= completedDays) return { day, active: null, passive: null, combined: null };
    const has = (event: BetaEvent) => rows.some((row) => row.day === day && row.event === event && row.count > 0);
    const active = has('open');
    return { day, active, passive: has('background') && !active, combined: active || has('movement') };
  });
  return {
    schema: 1, version: study.version, build: study.build, platform: Platform.OS, completedDays, buildChanged,
    activation: {
      firstObservedOpen: total('open') > 0, onboardingAfterConsent: total('onboarding') > 0,
      preciseLocationConfirmed: total('precisePermission') > 0, automaticEnabled: total('automatic') > 0,
      firstValidFix: total('fix') > 0, firstNewSurface: total('cells') > 0, firstMovement: total('movement') > 0,
      firstLandmark: total('landmarks') > 0, firstAward: total('awards') > 0,
    },
    totals: {
      opens: total('open'), validMovementDays: rows.filter((row) => row.event === 'movement' && row.count > 0).length,
      receivedLocations: total('received'), processedFixBatches: total('fix'), newCells: total('cells'),
      landmarks: total('landmarks'), awards: total('awards'),
    },
    issues: {
      gpsDisabled: total('gpsDisabled'), foregroundDenied: total('foregroundDenied'), backgroundDenied: total('backgroundDenied'),
      tracking: total('trackingError'), storage: total('databaseError'), map: total('mapError'),
    },
    retention,
  };
}

export function readBetaReport(now = Date.now()) {
  return queue(async () => {
    if (!canRecordBeta()) return null;
    return atomicWrite(await metricsDatabase(), async (db) => {
      const study = await db.getFirstAsync<Study>('SELECT started_at,version,build FROM beta_study WHERE id=1');
      return study ? betaReport(await db.getAllAsync<BetaRow>('SELECT day,event,count FROM beta_counts'), study, now) : null;
    });
  });
}
