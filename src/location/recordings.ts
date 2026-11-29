// Converteix les posicions natives en registres interns i avisa la interfície quan s'han desat.
import type { LocationObject } from 'expo-location';
import { processGpsPage, queueGpsFixes } from '../database/gpsInbox';
import { resolveNewTerritories } from '../database/territoryQueue';
import { resolveLandmarkSamples } from '../database/landmarkVisits';
import { processUnlocks } from '../database/unlocks';
import type { SavedStroke } from '../exploration/territory';
import type { ExplorationScope, TrackingMode } from '../types/exploration';
import { receivedFixes } from './fixes';
import { sendGpsNotice } from './gpsNotices';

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
  const fixes = receivedFixes(locations, mode, receivedAt);
  if (!fixes.length) return;
  // La cua queda en disc abans de calcular cap cel·la o obrir els catàlegs geogràfics.
  await queueGpsFixes(fixes, mode, receivedAt, tripId);
  await recoverRecordings();
}

export function recoverRecordings(drain = false, scope: ExplorationScope = 'real') {
  const current = (jobs.get(scope) ?? Promise.resolve()).then(async () => {
    // Processar moltes mostres en una sola activació pot superar el temps que ens dóna el sistema.
    let pages = 0;
    let more = true;
    while (more && (drain || pages < 3)) {
      const result = await processGpsPage(scope);
      if (!result) break;
      pages++;
      more = result.more;
      if (scope === 'real') notifyRecordings(result.strokes, result.journalChanged);
    }
    if (scope !== 'real') return;
    if (!pages) notifyRecordings();
    // Cada fase guarda la seva pròpia cua. Un error del catàleg no desfà les petjades confirmades.
    await Promise.allSettled([resolveNewTerritories({ drain }), resolveLandmarkSamples({ drain })]);
    await processUnlocks('real', drain).catch(() => undefined);
    await sendGpsNotice().catch(() => undefined);
  });
  jobs.set(scope, current.catch(() => undefined));
  return current;
}
