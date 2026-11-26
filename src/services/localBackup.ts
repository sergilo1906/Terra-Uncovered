// Exporta una còpia coherent de SQLite a un fitxer que controla l'usuari.
import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { backupDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { database } from '../database/database';

const staging = new Directory(Paths.cache, 'terra-uncovered-export');
const mimeType = 'application/vnd.sqlite3';

export function removeTemporaryBackups() {
  if (staging.exists) staging.delete();
}

export async function exportLocalBackup(title: string) {
  const folder = Platform.OS === 'android' ? await pickAndroidFolder() : null;
  if (Platform.OS === 'android' && !folder) return false;
  if (Platform.OS !== 'android' && !(await isAvailableAsync())) throw new Error('File export is unavailable.');

  const sourceDatabase = await database();
  const filename = `Terra-Uncovered-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`;
  removeTemporaryBackups();
  staging.create();
  const file = new File(staging, filename);
  try {
    const destDatabase = await openDatabaseAsync(filename, { useNewConnection: true }, staging.uri);
    try {
      await backupDatabaseAsync({ sourceDatabase, destDatabase });
      await destDatabase.execAsync('PRAGMA journal_mode = DELETE');
    } finally {
      await destDatabase.closeAsync();
    }

    if (folder) await file.copy(folder);
    else await shareAsync(file.uri, { mimeType, dialogTitle: title, UTI: 'public.database' });
    return !!folder;
  } finally {
    removeTemporaryBackups();
  }
}

async function pickAndroidFolder() {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ERR_PICKER_CANCELLED') return null;
    throw error;
  }
}
