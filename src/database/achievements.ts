// Consulta les estadístiques i desa cada fita desbloquejada una sola vegada.
import type { SQLiteDatabase } from 'expo-sqlite';
import { achievements } from '../services/achievements';
import type { ProgressStats } from '../types/exploration';

// SQLite calcula els totals a partir dels resums i agrupa les mètriques diàries en una sola lectura.
export const progressQuery = `SELECT cells, area, meters, trips, longest,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'country') AS countries,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'city') AS cities,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'region') AS regions,
  daily.days, daily.activeWeeks,
  (SELECT COALESCE(MAX(meters), 0) FROM expedition_archive WHERE finished_day IS NOT NULL) AS completedLongest,
  daily.recordMeters, daily.durationMs
  FROM statistics CROSS JOIN (
    SELECT COUNT(CASE WHEN observed = 1 THEN 1 END) AS days,
      COUNT(DISTINCT CASE WHEN observed = 1 THEN
        date(day, '-' || ((CAST(strftime('%w', day) AS INTEGER) + 6) % 7) || ' days') END) AS activeWeeks,
      COALESCE(MAX(meters), 0) AS recordMeters,
      COALESCE(SUM(duration_ms), 0) AS durationMs
    FROM daily_exploration
  ) AS daily WHERE statistics.id = 1`;

export async function saveEarnedAchievements(db: SQLiteDatabase, timestamp: number | null) {
  const stats = await db.getFirstAsync<ProgressStats>(progressQuery);
  if (!stats) throw new Error('Missing exploration statistics.');
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM achievements');
  const earned = new Set(rows.map(({ id }) => id));
  // Un identificador estable conserva la data original encara que canviï el text de la fita.
  for (const badge of achievements) {
    if (!earned.has(badge.id) && stats[badge.metric] >= badge.target) {
      await db.runAsync('INSERT INTO achievements (id, unlocked_at) VALUES (?, ?)', badge.id, timestamp);
    }
  }
}
