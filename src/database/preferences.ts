// Llegeix i desa opcions petites com l'idioma o el perfil de GPS.
import { database, write } from './database';

export async function getPreferences() {
  const db = await database();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM preferences');
  return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
}

export async function getPreference(key: string) {
  const db = await database();
  return (await db.getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', key))?.value ?? null;
}

export function savePreference(key: string, value: string) {
  return write((db) => db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, value,
  ));
}

export async function hasPersonalHistory() {
  const db = await database();
  return !!await db.getFirstAsync(`SELECT 1 WHERE EXISTS(SELECT 1 FROM cells)
    OR EXISTS(SELECT 1 FROM trips) OR EXISTS(SELECT 1 FROM markers) OR EXISTS(SELECT 1 FROM achievements)`);
}

// Posem totes dues preferències al dia juntes. L'atles amb rastres antics ja té un primer descobriment.
export function saveWelcome() {
  return write((db) => db.runAsync(`INSERT INTO preferences (key, value)
    VALUES ('welcomed', 'true'), ('welcomeStage', 'complete'),
      ('firstTracePending', CASE WHEN EXISTS (SELECT 1 FROM cells) THEN 'false' ELSE 'true' END)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`));
}
