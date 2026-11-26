// Llegeix i desa opcions petites com l'idioma o el perfil de GPS.
import { database, write } from './database';

export async function getPreferences() {
  const db = await database();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM preferences');
  return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
}

export function savePreference(key: string, value: string) {
  return write((db) => db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, value,
  ));
}
