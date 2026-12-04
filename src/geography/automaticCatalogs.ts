// Reprèn les instal·lacions i les cues GPS del país quan el catàleg és disponible.
import { pendingLandmarkCatalogs, replayLandmarkCountry } from '../database/landmarkVisits';
import { database } from '../database/database';
import { savePreference } from '../database/preferences';
import { pendingCatalogs, replayCountry } from '../database/territoryQueue';
import { processUnlocks } from '../database/unlocks';
import { catalogManifest, packageStatus, type CatalogKind } from './catalog';
import { catalogAddress } from './distribution';
import { automaticCatalogAllowed, downloadGeographicPack, manualCatalogTransfers } from './download';

export type CatalogPolicy = 'off' | 'wifi' | 'any';
let running: Promise<boolean> | undefined;

export function saveCatalogPolicy(policy: CatalogPolicy) {
  return savePreference('catalogDownloadPolicy', policy);
}

export async function replayInstalledCatalog(code: string, kind: CatalogKind, drain = false) {
  await (kind === 'geography' ? replayCountry(code, drain) : replayLandmarkCountry(code, drain));
  await processUnlocks('real', drain, code);
}

export function workOnCatalogs(signal: AbortSignal, allowTransfer: () => Promise<boolean>, allowManual?: () => Promise<boolean>) {
  if (running) return running;
  running = reconcile(signal, allowTransfer, allowManual).finally(() => { running = undefined; });
  return running;
}

async function reconcile(signal: AbortSignal, allowTransfer: () => Promise<boolean>, allowManual?: () => Promise<boolean>) {
  let changed = false;
  let downloaded = 0;
  if (signal.aborted) return changed;
  const manual = allowManual && await allowManual();
  if (signal.aborted) return changed;
  if (allowManual && manual) for (const job of await manualCatalogTransfers()) {
    if (signal.aborted || downloaded >= 2 || !(await allowManual()) || signal.aborted) break;
    const entry = catalogManifest(job.kind).packs[job.code];
    const address = entry && catalogAddress(job.kind, job.code, entry.file);
    if (!address) continue;
    downloaded++;
    try {
      await downloadGeographicPack(job.code, address, job.kind, { signal, mode: 'manual' });
      changed = true;
      if (!signal.aborted) await replayInstalledCatalog(job.code, job.kind);
    } catch { /* L'encàrrec manté l'estat, l'error i l'hora del següent intent. */ }
  }
  if (signal.aborted) return changed;
  const db = await database();
  if (signal.aborted) return changed;
  const [geography, landmarks, distance] = await Promise.all([pendingCatalogs(), pendingLandmarkCatalogs(),
    db.getAllAsync<{ country: string }>("SELECT DISTINCT pending AS country FROM unlock_lines WHERE pending<>''")]);
  if (signal.aborted) return changed;
  const countries = [...new Set([...geography, ...landmarks, ...distance].map(({ country }) => country))];
  for (const code of countries) {
    let replayed = false;
    for (const kind of ['geography', 'landmarks'] as const) {
      if (signal.aborted) return changed;
      const pending = kind === 'geography' ? geography : landmarks;
      const status = packageStatus(code, kind);
      if (status === 'unavailable') continue;
      try {
        if (status === 'available') {
          const entry = catalogManifest(kind).packs[code];
          const address = entry && catalogAddress(kind, code, entry.file);
          if (downloaded >= 2 || !address || !(await allowTransfer()) || signal.aborted ||
            !(await automaticCatalogAllowed(code, kind)) || signal.aborted) continue;
          downloaded++;
          await downloadGeographicPack(code, address, kind, { signal, mode: 'automatic' });
          changed = true;
        } else if (!pending.some(({ country }) => country === code)) continue;
        if (signal.aborted) return changed;
        await (kind === 'geography' ? replayCountry(code, false) : replayLandmarkCountry(code, false));
        replayed = true;
        changed = true;
      } catch { /* Les observacions i els trams pendents continuen a SQLite. */ }
    }
    if (!signal.aborted && (replayed || (distance.some(({ country }) => country === code) &&
      ['bundled', 'installed'].includes(packageStatus(code))))) await processUnlocks('real', false, code);
  }
  return changed;
}
