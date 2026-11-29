// Prepara còpies xifrades i comprova les importacions en un directori temporal aïllat.
import { Directory, File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { backupDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { backupApplicationId, backupVersion, validateBackup } from '../database/backupValidation';
import { database, queueDatabaseUse } from '../database/database';
import { LocalDataError } from '../database/failures';
import { currentSchemaVersion, migrate } from '../database/schema';
import { decryptBackup, encryptedHeaderBytes, encryptedPayloadSize, encryptedSize, encryptBackup, hasEncryptedHeader,
  maximumBackupBytes, newRecoveryKey } from './backupCipher';

const staging = new Directory(Paths.cache, 'terra-uncovered-export');
const restoreFolder = 'terra-uncovered-restore';
const sqliteHeader = 'SQLite format 3\0';
const reserveBytes = 16 * 1024 * 1024;
export type RequestBackupKey = (key?: string) => Promise<string | null>;

export function removeTemporaryBackups() {
  if (staging.exists) staging.delete();
  const restore = new Directory(Paths.cache, restoreFolder);
  if (restore.exists) restore.delete();
  for (const entry of Paths.cache.list()) {
    if (entry instanceof Directory && (entry.name === 'DocumentPicker' || /^terra-restore-\d{13}$/.test(entry.name))) entry.delete();
  }
}

function requireFreeSpace(bytes: number) {
  const available = Paths.availableDiskSpace;
  if (available < bytes + reserveBytes) throw new LocalDataError('storageFull');
}

function isSQLiteHeader(header: Uint8Array) {
  return header.length >= sqliteHeader.length && [...sqliteHeader].every((char, index) => header[index] === char.charCodeAt(0));
}

export async function exportLocalBackup(title: string, requestKey: RequestBackupKey) {
  const recoveryKey = await newRecoveryKey();
  if (!(await requestKey(recoveryKey))) return false;
  const folder = Platform.OS === 'android' ? await pickAndroidFolder() : null;
  if (Platform.OS === 'android' && !folder) return false;
  if (Platform.OS !== 'android' && !(await isAvailableAsync())) throw new Error('File export is unavailable.');

  const sourceDatabase = await database();
  const source = new File(sourceDatabase.databasePath.startsWith('file:') ? sourceDatabase.databasePath : `file://${sourceDatabase.databasePath}`);
  const liveSize = source.size + new File(source.parentDirectory, `${source.name}-wal`).size;
  if (liveSize > maximumBackupBytes) throw new Error('Backup is too large.');
  requireFreeSpace(liveSize * 2);
  if (staging.exists) staging.delete();
  staging.create();
  try {
    const snapshot = new File(staging, 'snapshot.sqlite');
    const destDatabase = await openDatabaseAsync(snapshot.name, { useNewConnection: true }, staging.uri);
    try {
      await backupDatabaseAsync({ sourceDatabase, destDatabase });
      await destDatabase.execAsync(`PRAGMA application_id = ${backupApplicationId}`);
      await destDatabase.execAsync('PRAGMA journal_mode = DELETE');
    } finally {
      await destDatabase.closeAsync();
    }

    requireFreeSpace(encryptedSize(snapshot.size));
    const encrypted = new File(staging, `Terra-Uncovered-${new Date().toISOString().replace(/[:.]/g, '-')}.terra`);
    encrypted.create();
    const input = snapshot.open();
    try {
      const output = encrypted.open();
      try { await encryptBackup(input, output, snapshot.size, recoveryKey); }
      finally { output.close(); }
    } finally { input.close(); }
    snapshot.delete();
    if (folder) await encrypted.copy(folder);
    else await shareAsync(encrypted.uri, { mimeType: 'application/octet-stream', dialogTitle: title, UTI: 'public.data' });
    return !!folder;
  } finally {
    try { if (staging.exists) staging.delete(); } catch { /* Es tornarà a provar en el següent inici. */ }
  }
}

export async function importLocalBackup(confirm: () => Promise<boolean>, requestKey: RequestBackupKey) {
  // A Android el selector conserva el permís temporal del proveïdor, sense fer una còpia il·limitada.
  const picked = await getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: false });
  if (picked.canceled) return false;
  const asset = picked.assets[0];
  if (!asset || !/^(file|content):\/\//.test(asset.uri)) throw new Error('Unsupported backup location.');
  const file = new File(asset.uri);
  const fileSize = file.size || asset.size || 0;
  if (fileSize < 16 || fileSize > encryptedSize(maximumBackupBytes)) throw new Error('Unsupported backup size.');
  requireFreeSpace(fileSize * 2);
  const stage = new Directory(Paths.cache, restoreFolder);
  if (stage.exists) stage.delete();
  stage.create();
  try {
    const selected = new File(stage, 'selected.bin');
    // La còpia conserva compatibilitat amb proveïdors Android que només admeten lectura seqüencial.
    await file.copy(selected);
    if (selected.size !== fileSize) throw new Error('Backup length changed during import.');
    const staged = new File(stage, 'source.sqlite');
    const handle = selected.open();
    try {
      const header = await handle.readBytes(encryptedHeaderBytes);
      if (hasEncryptedHeader(header)) {
        encryptedPayloadSize(header, fileSize);
        const key = await requestKey();
        if (!key) return false;
        staged.create();
        handle.offset = 0;
        const output = staged.open();
        try { await decryptBackup(handle, output, fileSize, key); }
        finally { output.close(); }
      } else if (!isSQLiteHeader(header) || fileSize > maximumBackupBytes) {
        throw new Error('Invalid SQLite header.');
      }
    } finally { handle.close(); }
    if (!staged.exists) await selected.move(staged);
    else selected.delete();
    const source = await openDatabaseAsync(staged.name, { useNewConnection: true }, stage.uri);
    try {
      // Primer validem la còpia aïllada i en mode lectura. La base del telèfon encara és intacta.
      await source.execAsync('PRAGMA trusted_schema = OFF; PRAGMA query_only = ON');
      const version = await backupVersion(source);
      const reference = await openDatabaseAsync('schema.sqlite', { useNewConnection: true }, stage.uri);
      try {
        await migrate(reference, version);
        await validateBackup(source, reference);
      } finally { await reference.closeAsync(); }
      if (!(await confirm())) return false;
      await source.execAsync('PRAGMA query_only = OFF; PRAGMA trusted_schema = ON');
      if (version < currentSchemaVersion) await migrate(source);
      // Una sessió oberta arriba pausada i inicia un tram nou si l'usuari la reprèn.
      await source.runAsync(`UPDATE trips SET paused_at = COALESCE(paused_at, ?), task_error_at = NULL,
        anchor_lat = NULL, anchor_lng = NULL, anchor_accuracy = NULL, footprint = '[]' WHERE ended_at IS NULL`, Date.now());
      // El dispositiu nou necessita una reactivació explícita del seguiment automàtic.
      await source.execAsync(`UPDATE gps_runtime SET paused=1,error=NULL WHERE id=1;
        DELETE FROM preferences WHERE key='localGpsNoticesSince'`);
      await source.execAsync('PRAGMA application_id = 0');
      // La substitució entra a la mateixa cua que les escriptures del GPS.
      await queueDatabaseUse(async (destDatabase) => {
        const trip = await destDatabase.getFirstAsync('SELECT 1 FROM trips WHERE ended_at IS NULL');
        if (trip) throw new Error('An expedition is still open.');
        await backupDatabaseAsync({ sourceDatabase: source, destDatabase });
      });
      return true;
    } finally { await source.closeAsync(); }
  } finally {
    // Un problema de neteja del cau no canvia el resultat de la còpia ja confirmada.
    try { if (stage.exists) stage.delete(); } catch { /* El sistema pot recuperar el cau. */ }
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
