// Converteix les posicions natives en registres interns i avisa la interfície quan s'han desat.
import type { LocationObject } from 'expo-location';
import { AppState, Platform } from 'react-native';
import { processGpsPage, queueGpsFixes } from '../database/gpsInbox';
import { resolveNewTerritories } from '../database/territoryQueue';
import { resolveLandmarkSamples } from '../database/landmarkVisits';
import { processUnlocks } from '../database/unlocks';
import type { SavedStroke } from '../exploration/territory';
import type { ExplorationScope, TrackingMode } from '../types/exploration';
import { type BetaObservation, canRecordBeta, recordBeta, recordBetaBatch } from '../services/betaMetrics';
import { nativeMilliseconds, receivedFixes } from './fixes';
import { sendGpsNotice } from './gpsNotices';
import { showDeliveredPosition } from './mapPosition';

const listeners = new Set<(strokes: SavedStroke[], journalChanged: boolean) => void>();
const jobs = new Map<ExplorationScope, Promise<unknown>>();

export function subscribeToRecordings(listener: (strokes: SavedStroke[], journalChanged: boolean) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifyRecordings(strokes: SavedStroke[] = [], journalChanged = false) {
  for (const listener of listeners) listener(strokes, journalChanged);
}

export async function recordLocations(locations: LocationObject[], mode: TrackingMode, tripId?: number) {
  const receivedAt = Date.now();
  const appState = AppState.currentState ?? null;
  const inBackground = mode === 'background' && appState === 'background';
  const fixes = receivedFixes(Platform.OS === 'ios' ? locations.map((fix) => nativeMilliseconds(fix, Platform.OS)) : locations,
    mode, receivedAt);
  const latest = fixes.at(-1);
  if (latest && AppState.currentState === 'active') showDeliveredPosition(latest);
  // La mateixa transacció també compta els descarts sense conservar-ne les coordenades.
  const accepted = await queueGpsFixes(fixes, mode, receivedAt, tripId, 'real', { count: locations.length, appState });
  if (!fixes.length) {
    await recordBeta({ received: locations.length }, receivedAt);
    return false;
  }
  // La cua queda en disc abans de calcular cap cel·la o obrir els catàlegs geogràfics.
  await recoverRecordings(false, 'real', { at: receivedAt, received: locations.length, inBackground });
  return accepted;
}

export function recoverRecordings(drain = false, scope: ExplorationScope = 'real',
  delivery?: { at: number; received: number; inBackground: boolean }) {
  const current = (jobs.get(scope) ?? Promise.resolve()).then(async () => {
    // Processar moltes mostres en una sola activació pot superar el temps que ens dóna el sistema.
    let pages = 0;
    let more = true;
    const measureBeta = scope === 'real' && canRecordBeta();
    const observations: BetaObservation[] = [];
    if (measureBeta && delivery) observations.push({ at: delivery.at, counts: { received: delivery.received } });
    while (more && (drain || pages < 3)) {
      const result = await processGpsPage(scope, measureBeta);
      if (!result) break;
      pages++;
      more = result.more;
      if (scope === 'real') notifyRecordings(result.strokes, result.journalChanged);
      for (const { at, cells, moving } of result.activity) {
        observations.push({ at, counts: { fix: 1, cells, movement: Number(moving), background: Number(moving && !!delivery?.inBackground) } });
      }
    }
    if (scope !== 'real') return;
    if (observations.length) await recordBetaBatch(observations);
    if (!pages) notifyRecordings();
    // Cada fase guarda la seva pròpia cua. Un error del catàleg no desfà les petjades confirmades.
    await Promise.allSettled([resolveNewTerritories({ drain }), resolveLandmarkSamples({ drain })]);
    await processUnlocks('real', drain).catch(() => undefined);
    await sendGpsNotice().catch(() => undefined);
  });
  jobs.set(scope, current.catch(() => undefined));
  return current;
}
