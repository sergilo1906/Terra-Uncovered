// Acumula les dades diàries abans de desar-les totes dins la mateixa transacció.
import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, splitByDay } from '../utils/calendar';

type Daily = { day: string; meters: number; area: number; durationMs: number; observed: number };

export class DailyTotals {
  private readonly totals = new Map<string, Daily>();

  private row(day: string) {
    const existing = this.totals.get(day);
    if (existing) return existing;
    const row = { day, meters: 0, area: 0, durationMs: 0, observed: 0 };
    this.totals.set(day, row);
    return row;
  }

  recordFix(timestamp: number, previous: number | null, meters: number, duration: number) {
    const day = this.row(dayKey(timestamp));
    day.observed = 1;
    if (previous === null || duration === 0) {
      day.meters += meters;
      return;
    }
    // Repartim el temps i la distància d'un tram que creua la mitjanit entre els dies corresponents.
    splitByDay(previous, timestamp, (key, elapsed) => {
      const row = this.row(key);
      row.meters += meters * elapsed / duration;
      row.durationMs += elapsed;
      row.observed = 1;
    });
  }

  discover(timestamp: number, area: number) {
    // La superfície correspon al dia en què s'ha descobert la cel·la per primer cop.
    const row = this.row(dayKey(timestamp));
    row.area += area;
    row.observed = 1;
  }

  async save(db: SQLiteDatabase) {
    for (const { day, meters, area, durationMs, observed } of this.totals.values()) {
      await db.runAsync(`INSERT INTO daily_exploration (day, meters, area, duration_ms, observed) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(day) DO UPDATE SET meters = meters + excluded.meters, area = area + excluded.area,
        duration_ms = duration_ms + excluded.duration_ms, observed = MAX(observed, excluded.observed)`,
      day, meters, area, durationMs, observed);
    }
  }
}
