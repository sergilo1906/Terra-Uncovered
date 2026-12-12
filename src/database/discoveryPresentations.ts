// Consulta fets confirmats i desa què ha revisat l'usuari sense modificar el seu progrés.
import type { SQLiteDatabase } from 'expo-sqlite';
import { withFreshDatabase, write } from './database';
import { readSnapshot } from './transaction';

export type DiscoveryKind = 'achievement' | 'territory' | 'country' | 'region' | 'city' | 'place' | 'expedition' | 'collection';
export type DiscoveryEntry = {
  id: string; kind: DiscoveryKind; entity: string; occurred_at: number;
  en: string | null; es: string | null; category: string | null; country: string | null; announced: number; reviewed: number;
};
export type DiscoveryReview = {
  generation: string; area: number; millimeters: number; previousArea: number; previousMillimeters: number;
  entries: DiscoveryEntry[]; total: number;
};
const pageSize = 12;

// Les targetes apunten a les fitxes originals. Si s'esborra un viatge, el seu avís tampoc es mostra.
const entries = `
  SELECT p.id,p.kind,p.entity,p.occurred_at,p.announced,p.reviewed,
    COALESCE(a.name_en,l.name_en,v.name_en,t.title) AS en, COALESCE(a.name_es,l.name_es,v.name_es,t.title) AS es,
    COALESCE(a.kind,l.category) AS category,
    (SELECT substr(value,9) FROM json_each(l.territories) WHERE value LIKE 'country:%' LIMIT 1) AS country
  FROM discovery_presentations p
  LEFT JOIN unlock_awards a ON p.kind='territory' AND a.territory=p.entity
  LEFT JOIN poi_visits l ON p.kind='place' AND l.place=p.entity
  LEFT JOIN visited_places v ON p.kind IN ('city','region') AND v.kind=p.kind AND v.id=p.entity
  LEFT JOIN trips t ON p.kind='expedition' AND t.id=CAST(p.entity AS INTEGER)`;
const pendingOrder = ` ORDER BY CASE WHEN id='achievement:firstTitle' THEN 0
  WHEN kind='country' OR kind='collection' OR (kind='territory' AND category='country') THEN 1 ELSE 2 END,
  occurred_at DESC,id LIMIT ?`;

export function readDiscoveries() {
  return withFreshDatabase((connection) => readSnapshot(connection, async (db): Promise<DiscoveryReview> => {
    const metrics = await db.getFirstAsync<Omit<DiscoveryReview, 'entries' | 'total'>>(`
      SELECT generation,s.area AS area,d.millimeters AS millimeters,
        r.area AS previousArea,r.millimeters AS previousMillimeters
      FROM discovery_review r CROSS JOIN statistics s CROSS JOIN unlock_distance d WHERE r.id=1`);
    if (!metrics) throw new Error('Missing discovery checkpoint.');
    const total = await db.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM discovery_presentations WHERE reviewed=0');
    return { ...metrics, total: total?.total ?? 0,
      entries: await db.getAllAsync<DiscoveryEntry>(`SELECT * FROM (${entries} WHERE p.reviewed=0)${pendingOrder}`, pageSize) };
  }), 'real');
}

export function recentDiscoveries() {
  return withFreshDatabase((db) => db.getAllAsync<DiscoveryEntry>(`${entries} ORDER BY p.occurred_at DESC,p.id LIMIT 40`), 'real');
}

export function trackAtlasOpening() {
  return write((db) => db.runAsync('UPDATE discovery_review SET opened_at=? WHERE id=1', Date.now()));
}

export function claimCelebration(generation: string, id: string) {
  return write(async (db) => (await db.runAsync(`UPDATE discovery_presentations SET announced=1 WHERE id=?
    AND reviewed=0 AND announced=0 AND EXISTS(SELECT 1 FROM discovery_review WHERE generation=?)`, id, generation)).changes === 1);
}

export function reviewDiscoveries(snapshot: DiscoveryReview, discarded = false) {
  return write(async (db) => {
    // Una acció que arriba tard d'una altra còpia o d'un progrés esborrat no té cap efecte.
    const result = await db.runAsync(`UPDATE discovery_review
      SET area=MAX(area,?),millimeters=MAX(millimeters,?),reviewed_at=? WHERE id=1 AND generation=?`,
    snapshot.area, snapshot.millimeters, Date.now(), snapshot.generation);
    if (!result.changes) return;
    await db.runAsync(`UPDATE discovery_presentations SET reviewed=? WHERE reviewed=0
      AND id IN (SELECT value FROM json_each(?))`, discarded ? 2 : 1, JSON.stringify(snapshot.entries.map(({ id }) => id)));
    await db.runAsync(`UPDATE poi_events SET shown=1 WHERE place IN (SELECT value FROM json_each(?))`,
      JSON.stringify(snapshot.entries.filter(({ kind }) => kind === 'place').map(({ entity }) => entity)));
  });
}

export function saveCompletedCollections(generation: string, completions: readonly { collection: string; cause: DiscoveryEntry }[]) {
  return write(async (db) => {
    let changed = false;
    for (const { collection, cause } of completions) {
      const row = await db.runAsync(`INSERT OR IGNORE INTO discovery_presentations(id,kind,entity,occurred_at)
        SELECT ?,'collection',?,occurred_at FROM discovery_presentations WHERE id=?
          AND EXISTS(SELECT 1 FROM discovery_review WHERE generation=?)`,
      `collection:${collection}`, collection, cause.id, generation);
      if (row.changes) changed = true;
    }
    return changed;
  });
}

export async function resetDiscoveryReview(db: SQLiteDatabase) {
  // La importació restaura els fets de la còpia. Reobrir-los al passaport segueix sent possible.
  await db.execAsync(`
    UPDATE discovery_presentations SET reviewed=2,announced=1 WHERE reviewed=0;
    UPDATE poi_events SET shown=1 WHERE shown=0;
    UPDATE discovery_review SET generation=lower(hex(randomblob(16))),opened_at=NULL,reviewed_at=NULL,
      area=(SELECT area FROM statistics WHERE id=1),millimeters=(SELECT millimeters FROM unlock_distance WHERE id=1) WHERE id=1;
  `);
}
