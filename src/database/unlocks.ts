// Consulta indicis verificats, concedeix el premi una sola vegada i publica els canvis després del COMMIT.
import type { SQLiteDatabase } from 'expo-sqlite';
import { geographyManifest, landmarkManifest, packageStatus, territoryEntry } from '../geography/catalog';
import { currentCatalogId, equivalents } from '../geography/model';
import type { ExplorationScope } from '../types/exploration';
import { recordBeta } from '../services/betaMetrics';
import { unlockDefinition, type UnlockDefinition } from '../unlock/catalog';
import { evaluateCountry, evaluateTerritory, unlockProgress, unlockRulesVersion, type UnlockRecord } from '../unlock/rules';
import { database, withFreshDatabase, write } from './database';
import { readSnapshot } from './transaction';
import { attributeNewDistance, captureNewDistance } from './unlockDistance';

type Dirty = { territory: string; observed_at: number; country: string | null };
export type Award = UnlockRecord & { territory: string; kind: string; name_en: string; name_es: string; shown: number };
const listeners = new Set<(scope: ExplorationScope, added: string[]) => void>();
const queues = new Map<ExplorationScope, Promise<unknown>>();
const placeholders = (keys: unknown[]) => keys.map(() => '?').join(',');

export function subscribeUnlocks(listener: (scope: ExplorationScope, added: string[]) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function readProgress(db: SQLiteDatabase, definition: UnlockDefinition, ancestors: string[] = []) {
  const { entry, references, rules, targets, zones, territoryKeys, placeKeys } = definition;
  const inTerritory = placeholders(territoryKeys);
  const goals = [...new Set([...targets, ...references].flatMap(({ id }) => placeKeys(id)))];
  const [saved, distance, presence, observed, inherited] = await Promise.all([
    db.getFirstAsync<Award>(`SELECT * FROM unlock_awards WHERE territory IN (${inTerritory}) ORDER BY unlocked_at,territory LIMIT 1`, ...territoryKeys),
    db.getFirstAsync<{ mm: number }>(`SELECT SUM(mm) AS mm FROM unlock_totals WHERE territory IN (${inTerritory})`, ...territoryKeys),
    db.getFirstAsync(`SELECT 1 FROM geography_visits WHERE territory_id IN (${inTerritory})
      UNION ALL SELECT 1 FROM unlock_place_links WHERE territory IN (${inTerritory}) LIMIT 1`, ...territoryKeys, ...territoryKeys),
    goals.length ? db.getAllAsync<{ place: string }>(`SELECT DISTINCT place FROM unlock_place_links
      WHERE territory IN (${inTerritory}) AND place IN (${placeholders(goals)})`, ...territoryKeys, ...goals) : [],
    ancestors.length ? db.getFirstAsync<{ name_en: string; name_es: string }>(`SELECT name_en,name_es FROM unlock_awards
      WHERE territory IN (${placeholders(ancestors)}) ORDER BY unlocked_at,territory LIMIT 1`, ...ancestors) : null,
  ]);
  const visits = new Set(observed.map(({ place }) => place));
  const seen = (id: string) => placeKeys(id).some((key) => visits.has(key));
  const landmarks = targets.filter(({ id }) => seen(id));
  const capitals = references.filter(({ id }) => seen(id));
  const subdivisions = new Set(landmarks.map(({ subdivision }) => subdivision).filter(Boolean)).size;
  const mm = distance?.mm ?? 0;
  const zoneKeys = new Map(zones.flatMap(({ id }) => equivalents(id, geographyManifest.equivalences).map((key) => [key, id])));
  const completedZones = zoneKeys.size ? await db.getAllAsync<{ territory: string }>(`SELECT territory FROM unlock_awards
    WHERE kind='zone' AND territory IN (${placeholders([...zoneKeys.keys()])})`, ...zoneKeys.keys()) : [];
  const completedZoneIds = [...new Set(completedZones.flatMap(({ territory }) => zoneKeys.get(territory) ?? []))];
  const ownZones = completedZoneIds.length;
  const country = entry.kind === 'country' ? evaluateCountry(zones.length, ownZones, capitals.length > 0, references.length) : null;
  const local = rules ? evaluateTerritory(rules, { mm, landmarks: landmarks.length, subdivisions,
    references: references.length, referenceVisited: capitals.length > 0 }) : null;
  const methods = country?.methods ?? local?.methods ?? [];
  return { entry, saved, inherited, mm, landmarks, targets, capitals, references, subdivisions, ownZones, completedZoneIds, zones, totalZones: zones.length,
    rules, methods, remaining: local?.remaining, requiredZones: country?.required, catalogReady: definition.catalogReady,
    ...unlockProgress(methods, !!presence || !!mm || !!observed.length, saved) };
}

async function inheritedKeys({ entry }: UnlockDefinition) {
  if (entry.kind === 'country') return [];
  const ids = new Set([`country:${entry.country}`, entry.detail.group, entry.detail.parent,
    ...Array.isArray(entry.detail.zones) ? entry.detail.zones : []].filter((id): id is string => !!id));
  let parent = entry.detail.parent;
  const visited = new Set([entry.id]);
  for (let depth = 0; parent && depth < 4 && !visited.has(parent); depth++) {
    visited.add(parent);
    const row = await territoryEntry(parent);
    parent = row?.detail.parent;
    if (parent) ids.add(parent);
  }
  const aliases = geographyManifest.equivalences;
  return [...new Set([...ids].filter((id) => currentCatalogId(id, aliases) !== entry.id)
    .flatMap((id) => equivalents(id, aliases)))];
}

export async function territorialProgress(id: string, scope: ExplorationScope) {
  const definition = await unlockDefinition(id);
  if (!definition) return null;
  const ancestors = await inheritedKeys(definition);
  // La fitxa llegeix una sola versió confirmada. L'avaluació de premis ja és dins una escriptura.
  return withFreshDatabase((db) => readSnapshot(db, () => readProgress(db, definition, ancestors)), scope);
}

async function evaluateBatch(scope: ExplorationScope) {
  const db = await database(scope);
  const limit = 16;
  const rows = await db.getAllAsync<Dirty>('SELECT * FROM unlock_dirty WHERE country IS NULL ORDER BY observed_at,territory LIMIT ?', limit);
  if (!rows.length) return { changed: [], more: false };
  const definitions: { row: Dirty; definition: UnlockDefinition | null }[] = [];
  for (const row of rows) definitions.push({ row, definition: await unlockDefinition(row.territory) });
  const changed = await write(async (transaction) => {
    const changed: string[] = [];
    for (const { row, definition } of definitions) {
      const code = row.territory.split(':')[1];
      const current = await transaction.getFirstAsync<Dirty>('SELECT * FROM unlock_dirty WHERE territory=?', row.territory);
      if (!current || current.country !== row.country) continue;
      const state = definition && (definition.rules || definition.entry.kind === 'country') ? await readProgress(transaction, definition) : null;
      if (state?.completed && !state.saved) {
        const { entry, completed, mm, rules, landmarks, subdivisions, capitals, requiredZones, totalZones, ownZones } = state;
        await transaction.runAsync(`INSERT INTO unlock_awards(territory,kind,name_en,name_es,unlocked_at,method,rules_version,catalog_version,requirements)
          VALUES(?,?,?,?,?,?,?,?,?)`, entry.id, entry.kind, entry.en, entry.es, current.observed_at, completed,
        unlockRulesVersion, geographyManifest.version, JSON.stringify({ rules, mm, landmarks: landmarks.map(({ id }) => id), subdivisions,
          references: definition?.references.map(({ id }) => id), capitals: capitals.map(({ id }) => id), requiredZones, totalZones, ownZones }));
        if (entry.kind === 'zone') await transaction.runAsync(`INSERT INTO unlock_dirty(territory,observed_at) VALUES(?,?)
          ON CONFLICT(territory) DO UPDATE SET observed_at=MAX(unlock_dirty.observed_at,excluded.observed_at),country=NULL`,
        `country:${entry.country}`, current.observed_at);
        changed.push(entry.id);
      }
      // Els llocs pendents es tornen a comprovar quan s'instal·la el paquet del país.
      const keep = !state?.saved && !state?.completed && code &&
        (packageStatus(code, 'geography') === 'available' || packageStatus(code, 'landmarks') === 'available');
      if (keep) await transaction.runAsync('UPDATE unlock_dirty SET country=? WHERE territory=?', code, row.territory);
      else await transaction.runAsync('DELETE FROM unlock_dirty WHERE territory=?', row.territory);
    }
    return changed;
  }, scope);
  return { changed, more: rows.length === limit };
}

export function processUnlocks(scope: ExplorationScope = 'real', drain = false, country?: string) {
  const operation = (queues.get(scope) ?? Promise.resolve()).then(async () => {
    if (drain && !country) await refreshRules(scope);
    if (country) await write((db) => db.runAsync('UPDATE unlock_dirty SET country=NULL WHERE country=?', country), scope);
    const changed: string[] = [];
    let more: boolean;
    do {
      const strokes = !country && await captureNewDistance(scope);
      const lines = await attributeNewDistance(scope, country);
      const result = await evaluateBatch(scope);
      changed.push(...result.changed);
      // Una zona pot haver posat el país a la cua, fins i tot si el lot no era ple.
      const parent = result.changed.some((id) => id.startsWith('zone:')) ? await evaluateBatch(scope) : null;
      if (parent) changed.push(...parent.changed);
      more = strokes || lines || result.more || !!parent?.more;
    } while (drain && more);
    for (const notify of listeners) notify(scope, changed);
    if (scope === 'real' && changed.length) await recordBeta({ awards: changed.length });
  });
  queues.set(scope, operation.catch(() => undefined));
  return operation;
}

async function refreshRules(scope: ExplorationScope) {
  const key = 'territorialEvaluationVersion';
  const now = `${unlockRulesVersion}:${geographyManifest.world.sha256}:${landmarkManifest.world.sha256}`;
  const current = await (await database(scope)).getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key=?', key);
  if (current?.value === now) return;
  await write(async (db) => {
    // Una edició nova torna a avaluar només els territoris amb indicis. Els premis continuen sent permanents.
    if (current) await db.runAsync(`INSERT INTO unlock_dirty(territory,observed_at) SELECT territory,? FROM (
      SELECT territory FROM unlock_totals UNION SELECT territory FROM unlock_place_links UNION SELECT territory_id FROM geography_visits
      ) WHERE territory NOT IN (SELECT territory FROM unlock_awards) ON CONFLICT(territory) DO UPDATE SET country=NULL`, Date.now());
    await db.runAsync('INSERT OR REPLACE INTO preferences VALUES(?,?)', key, now);
  }, scope);
}

export async function recentAwards(scope: ExplorationScope, unseen = false) {
  return withFreshDatabase((db) => db.getAllAsync<Award>(`SELECT * FROM unlock_awards ${unseen ? 'WHERE shown=0' : ''}
    ORDER BY unlocked_at DESC,territory LIMIT 30`), scope);
}

export function acknowledgeAwards(scope: ExplorationScope, ids: string[]) {
  return ids.length ? write((db) => db.runAsync(`UPDATE unlock_awards SET shown=1 WHERE territory IN (${placeholders(ids)})`, ...ids), scope)
    : Promise.resolve();
}
