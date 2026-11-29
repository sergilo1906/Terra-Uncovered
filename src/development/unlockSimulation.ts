// Introdueix una prova manual en una base separada. No pot escriure al progrés real.
import { write } from '../database/database';
import { processUnlocks, territorialProgress } from '../database/unlocks';
import { landmarkInfo, type LandmarkRow } from '../landmarks/catalog';
import { mmPerKm } from '../unlock/rules';

export async function simulateUnlockEvidence(territory: string, place?: LandmarkRow) {
  if (!__DEV__) return;
  const now = Date.now();
  await write(async (db) => {
    if (place?.dwell) await db.runAsync(`INSERT OR IGNORE INTO poi_visits VALUES(?,?,?,?,?,?,?,1,?,1)`,
      place.id, place.en, place.es, place.category, now, now, place.dwell, JSON.stringify(landmarkInfo(place).territories));
    else if (!place) await db.runAsync(`INSERT INTO unlock_totals VALUES(?,?) ON CONFLICT(territory) DO UPDATE SET mm=unlock_totals.mm+excluded.mm`,
      territory, mmPerKm);
    await db.runAsync(`INSERT INTO unlock_dirty(territory,observed_at) VALUES(?,?) ON CONFLICT(territory) DO UPDATE SET
      observed_at=excluded.observed_at,country=NULL`, territory, now);
  }, 'simulation');
  await processUnlocks('simulation', true);
}

export const visualAwards = ['group:IRL:CORK', 'zone:IRL:MUNSTER', 'country:IRL', 'region:ESP:CT', 'country:ESP'] as const;

export async function simulateVisualAward(id: typeof visualAwards[number]) {
  if (!__DEV__) return;
  const progress = await territorialProgress(id, 'simulation');
  if (!progress) throw new Error('Missing simulated territory.');
  const now = Date.now();
  const targets = progress.entry.kind === 'country' ? progress.zones : [progress.entry];
  const references = progress.entry.kind === 'country' ? progress.references.slice(0, 1) : progress.entry.kind === 'region' ? progress.targets : [];
  await write(async (db) => {
    // Només preparem proves; el mateix motor avalua i concedeix el premi.
    for (const { id: territory } of targets) {
      if (progress.entry.kind !== 'region') await db.runAsync(`INSERT INTO unlock_totals VALUES(?,?) ON CONFLICT(territory)
        DO UPDATE SET mm=MAX(mm,excluded.mm)`, territory, 500 * mmPerKm);
      await db.runAsync(`INSERT INTO unlock_dirty(territory,observed_at) VALUES(?,?) ON CONFLICT(territory)
        DO UPDATE SET observed_at=excluded.observed_at,country=NULL`, territory, now);
    }
    for (const place of references) {
      if (!place.dwell) continue;
      await db.runAsync('INSERT OR IGNORE INTO poi_visits VALUES(?,?,?,?,?,?,?,1,?,1)',
        place.id, place.en, place.es, place.category, now, now, place.dwell, JSON.stringify(landmarkInfo(place).territories));
    }
  }, 'simulation');
  await processUnlocks('simulation', true);
  if (!(await territorialProgress(id, 'simulation'))?.saved) throw new Error('No simulated award.');
}
