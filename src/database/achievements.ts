// Consulta les estadístiques i desa cada fita desbloquejada una sola vegada.
import type { SQLiteDatabase } from 'expo-sqlite';
import { achievements } from '../services/achievements';
import type { ProgressStats } from '../types/exploration';

// SQLite calcula els totals a partir dels resums, sense que React hagi de carregar els punts de ruta.
export const progressQuery = `SELECT cells, area, meters, trips, longest,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'country') AS countries,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'city') AS cities,
  (SELECT COUNT(*) FROM visited_places WHERE kind = 'region') AS regions,
  (SELECT COUNT(*) FROM daily_exploration WHERE observed = 1) AS days,
  (SELECT COUNT(DISTINCT date(day, '-' || ((CAST(strftime('%w', day) AS INTEGER) + 6) % 7) || ' days'))
    FROM daily_exploration WHERE observed = 1) AS activeWeeks,
  (SELECT COALESCE(MAX(meters), 0) FROM expedition_archive WHERE finished_day IS NOT NULL) AS completedLongest,
  (SELECT COALESCE(MAX(meters), 0) FROM daily_exploration) AS recordMeters,
  (SELECT COALESCE(SUM(duration_ms), 0) FROM daily_exploration) AS durationMs
  FROM statistics WHERE id = 1`;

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
