// Desa països i ciutats identificats sense duplicar-los dins la base de dades.
import type { SQLiteDatabase } from 'expo-sqlite';
import { placesAt } from '../exploration/places';
import type { Coordinate, VisitedPlace } from '../types/exploration';
import { dayKey } from '../utils/calendar';

type Visit = { place: VisitedPlace; trip: number; day: string; first: number; last: number };

export class PlaceVisits {
  private readonly found = new Set<string>();
  private readonly visits = new Map<string, Visit>();

  async record(db: SQLiteDatabase, point: Coordinate, timestamp: number, trip?: number) {
    let changed = false;
    for (const place of placesAt(point, trip !== undefined)) {
      const { kind, id, nameEn, nameEs } = place;
      const key = `${kind}:${id}`;
      if (trip !== undefined) {
        const day = dayKey(timestamp);
        const visitKey = `${key}:${trip}:${day}`;
        const pending = this.visits.get(visitKey);
        if (pending) {
          pending.first = Math.min(pending.first, timestamp);
          pending.last = Math.max(pending.last, timestamp);
        } else this.visits.set(visitKey, { place, trip, day, first: timestamp, last: timestamp });
      }
      if (this.found.has(key)) continue;
      this.found.add(key);
      const result = await db.runAsync(`INSERT INTO visited_places (kind, id, name_en, name_es, first_seen_at)
        VALUES (?, ?, ?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET first_seen_at = excluded.first_seen_at
        WHERE excluded.first_seen_at < visited_places.first_seen_at`, kind, id, nameEn, nameEs, timestamp);
      changed ||= !!result.changes;
    }
    return changed;
  }

  async save(db: SQLiteDatabase) {
    // Un segell per lloc, expedició i dia. Les lectures de GPS només ajusten els extrems.
    for (const { place, trip, day, first, last } of this.visits.values()) {
      await db.runAsync(`INSERT INTO place_visits VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(kind, place_id, trip_id, day) DO UPDATE SET
          first_at = MIN(first_at, excluded.first_at), last_at = MAX(last_at, excluded.last_at)`,
      place.kind, place.id, trip, day, first, last);
    }
  }
}
