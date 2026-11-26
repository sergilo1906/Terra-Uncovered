// Desa països i ciutats identificats sense duplicar-los dins la base de dades.
import type { SQLiteDatabase } from 'expo-sqlite';
import { placesAt } from '../exploration/places';
import type { Coordinate } from '../types/exploration';

export class PlaceVisits {
  private readonly found = new Set<string>();

  async record(db: SQLiteDatabase, point: Coordinate, timestamp: number) {
    let changed = false;
    for (const { kind, id, nameEn, nameEs } of placesAt(point)) {
      const key = `${kind}:${id}`;
      if (this.found.has(key)) continue;
      this.found.add(key);
      const result = await db.runAsync(`INSERT INTO visited_places (kind, id, name_en, name_es, first_seen_at)
        VALUES (?, ?, ?, ?, ?) ON CONFLICT(kind, id) DO NOTHING`, kind, id, nameEn, nameEs, timestamp);
      changed ||= !!result.changes;
    }
    return changed;
  }
}
