// Prepara una còpia xifrada i restaura el progrés només després de validar-lo en SQLite.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { backupDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { backupApplicationId, backupVersion, validateBackup } from '../database/backupValidation';
import { database, queueDatabaseUse } from '../database/database';
import { directoryPickerCancelled, LocalDataError, localDataFailure } from '../database/failures';
import { resetDiscoveryReview } from '../database/discoveryPresentations';
import { currentSchemaVersion, migrate } from '../database/schema';
import { restoreSnapshot } from '../database/restore';
import { decryptBackup, encryptedHeaderBytes, encryptedPayloadSize, encryptedSize, encryptBackup, hasEncryptedHeader,
  maximumBackupBytes, newRecoveryKey } from './backupCipher';

const temporary = new Directory(Paths.cache, 'terra-backup-work');
const recovery = new Directory(Paths.document, 'terra-recovery');
const reserveBytes = 16 * 1024 * 1024;
const sqliteHeader = 'SQLite format 3\0';
let backupInUse = false;
export type RequestBackupKey = (key?: string) => Promise<string | null>;
export type BackupSummary = { version: number; cells: number; trips: number; markers: number; photos: number; awards: number; area: number };

export function removeTemporaryBackups() {
  if (backupInUse) return;
  for (const name of ['terra-backup-work', 'terra-uncovered-export', 'terra-uncovered-restore']) {
    const directory = new Directory(Paths.cache, name);
    if (directory.exists) directory.delete();
  }
}

export function temporaryBackupBytes() {
  return ['terra-backup-work', 'terra-uncovered-export', 'terra-uncovered-restore'].reduce((total, name) => {
    const folder = new Directory(Paths.cache, name);
    return total + (folder.exists ? folder.size ?? 0 : 0);
  }, 0);
}

export function localRecoveryFiles() {
  return recovery.exists ? recovery.list().filter((entry): entry is File =>
    entry instanceof File && /^before-[a-f0-9-]{36}\.sqlite$/.test(entry.name)) : [];
}

export function eraseRecoveryFiles() {
  if (!backupInUse) for (const file of localRecoveryFiles()) file.delete();
}

export function deleteLocalRecovery(file: File) {
  if (backupInUse) throw Error('A backup is in use.');
  // Només es pot esborrar una de les còpies de recuperació de l'app.
  if (localRecoveryFiles().some((entry) => entry.uri === file.uri)) file.delete();
}

export function requireBackupSpace(bytes: number) {
  if (Paths.availableDiskSpace < bytes + reserveBytes) throw new LocalDataError('storageFull');
}

export function sqliteFiles(db: Pick<SQLiteDatabase, 'databasePath'>) {
  const file = new File(db.databasePath.startsWith('file:') ? db.databasePath : `file://${db.databasePath}`);
  return [file, ...['-wal', '-shm', '-journal'].map((suffix) => new File(file.parentDirectory, file.name + suffix))];
}

export function sqliteDiskBytes(db: Pick<SQLiteDatabase, 'databasePath'>) {
  return sqliteFiles(db).reduce((sum, file) => sum + (file.exists ? file.size : 0), 0);
}

function withBackupFolder<T>(operation: (folder: Directory) => Promise<T>) {
  if (backupInUse) throw Error('Another backup operation is active.');
  backupInUse = true;
  const folder = new Directory(temporary, randomUUID());
  return Promise.resolve().then(() => {
    folder.create({ intermediates: true });
    return operation(folder);
  }).finally(() => {
    try { if (folder.exists) folder.delete(); } catch { /* El cau es pot netejar després. */ }
    backupInUse = false;
  });
}

function isSQLiteHeader(header: Uint8Array) {
  return header.length >= sqliteHeader.length && [...sqliteHeader].every((char, index) => header[index] === char.charCodeAt(0));
}

async function assertIntegrity(db: SQLiteDatabase) {
  if ((await db.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check(1)'))?.quick_check !== 'ok' ||
    await db.getFirstAsync('PRAGMA foreign_key_check')) throw new LocalDataError('databaseCorrupt');
}

async function snapshotDatabase(sourceDatabase: SQLiteDatabase, folder: Directory, name: string, portable: boolean) {
  const destDatabase = await openDatabaseAsync(name, { useNewConnection: true }, folder.uri);
  try {
    await backupDatabaseAsync({ sourceDatabase, destDatabase });
    await destDatabase.execAsync('PRAGMA journal_mode=DELETE');
    if (portable) await destDatabase.execAsync(`PRAGMA application_id=${backupApplicationId}`);
    await assertIntegrity(destDatabase);
  } finally { await destDatabase.closeAsync(); }
  return new File(folder, name);
}

async function prepareEncryptedBackup(folder: Directory, recoveryKey: string, time: number) {
  const db = await database();
  const { bytes } = (await db.getFirstAsync<{ bytes: number }>(
    'SELECT (SELECT page_count FROM pragma_page_count()) * (SELECT page_size FROM pragma_page_size()) AS bytes'))!;
  requireBackupSpace(encryptedSize(bytes) + bytes);
  const snapshot = await queueDatabaseUse((source) => snapshotDatabase(source, folder, 'snapshot.sqlite', true));
  requireBackupSpace(encryptedSize(snapshot.size));
  const name = `Terra-Uncovered-${new Date(time).toISOString().replace(/[:.]/g, '-')}.terra`;
  const encrypted = new File(folder, name);
  encrypted.create();
  const input = snapshot.open();
  try {
    const output = encrypted.open();
    try { await encryptBackup(input, output, snapshot.size, recoveryKey); }
    finally { output.close(); }
  } finally { input.close(); }
  if (encrypted.size !== encryptedSize(snapshot.size)) throw Error('Encrypted file is incomplete.');
  snapshot.delete();
  return encrypted;
}

export async function exportLocalBackup(title: string, requestKey: RequestBackupKey) {
  return withBackupFolder(async (folder) => {
    const key = await newRecoveryKey();
    if (!(await requestKey(key))) return;
    const destination = Platform.OS === 'android' ? await pickAndroidFolder() : undefined;
    if (destination === null) return;
    const time = Date.now();
    const encrypted = await prepareEncryptedBackup(folder, key, time);
    await deliverBackup(encrypted, title, destination ?? undefined);
    return { time, verifiedDestination: destination !== undefined };
  });
}

export function writeScheduledBackup(destination: Directory, key: string, time: number) {
  return withBackupFolder(async (folder) => {
    const encrypted = await prepareEncryptedBackup(folder, key, time);
    destination.create({ idempotent: true, intermediates: true });
    const stored = new File(destination, `automatic-${time}.terra`);
    // La còpia anterior queda disponible fins que la nova ha acabat.
    await encrypted.move(stored);
    return stored;
  });
}

export async function exportScheduledFile(file: File, title: string) {
  return withBackupFolder(async () => {
    const destination = Platform.OS === 'android' ? await pickAndroidFolder() : undefined;
    if (destination === null) return false;
    await deliverBackup(file, title, destination ?? undefined);
    return true;
  });
}

async function deliverBackup(file: File, title: string, destination?: Directory) {
  if (destination) await file.copy(destination);
  else {
    if (!(await isAvailableAsync())) throw Error('File export is unavailable.');
    await shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: title, UTI: 'public.data' });
  }
}

export async function backupSummary(db: SQLiteDatabase, version: number): Promise<BackupSummary> {
  const data = await db.getFirstAsync<Omit<BackupSummary, 'version'>>(`SELECT
    (SELECT COUNT(*) FROM cells) AS cells,(SELECT COUNT(*) FROM trips) AS trips,
    (SELECT COUNT(*) FROM markers) AS markers,(SELECT COUNT(*) FROM trip_photos) AS photos,
    (SELECT COUNT(*) FROM unlock_awards) AS awards,(SELECT COALESCE(SUM(area),0) FROM cells) AS area`);
  if (!data) throw Error('Missing backup summary.');
  return { version, ...data };
}

// El selector d'Android pot donar un URI d'un proveïdor. Llegim en ordre i aturem la còpia si en canvia la mida.
async function stagePickedBackup(file: File, selected: File, expected: number) {
  try {
    if (file.uri.startsWith('file://')) {
      await file.copy(selected);
    } else {
      selected.create();
      const output = selected.open();
      try {
        const reader = file.readableStream().getReader();
        try {
          let received = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            received += value.length;
            if (received > expected) throw new LocalDataError('backupFormatError');
            await output.writeBytes(value);
          }
        } finally { await reader.cancel().catch(() => undefined); }
      } finally { output.close(); }
    }
    if (selected.size !== expected) throw new LocalDataError('backupFormatError');
  } catch (failure) {
    const reason = localDataFailure(failure);
    throw new LocalDataError(reason === 'storageFull' || reason === 'backupFormatError' ? reason : 'backupFileError');
  }
}

export async function importLocalBackup(confirm: (summary: BackupSummary) => Promise<boolean>, requestKey: RequestBackupKey,
  beforeReplace: () => Promise<void>) {
  return withBackupFolder(async (folder) => {
    const picked = await getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: false })
      .catch(() => { throw new LocalDataError('backupFileError'); });
    if (picked.canceled) return false;
    const asset = picked.assets[0];
    if (!asset || !/^(file|content):\/\//.test(asset.uri)) throw new LocalDataError('backupFileError');
    const file = new File(asset.uri);
    const fileSize = asset.size ?? (asset.uri.startsWith('file://') ? file.size : 0);
    if (!Number.isSafeInteger(fileSize) || fileSize < 16 || fileSize > encryptedSize(maximumBackupBytes)) {
      throw new LocalDataError('backupFormatError');
    }
    requireBackupSpace(fileSize * 2);
    const selected = new File(folder, 'selected.bin');
    await stagePickedBackup(file, selected, fileSize);
    const staged = new File(folder, 'source.sqlite');
    const input = selected.open();
    try {
      const header = await input.readBytes(encryptedHeaderBytes);
      if (hasEncryptedHeader(header)) {
        try { encryptedPayloadSize(header, fileSize); }
        catch { throw new LocalDataError('backupFormatError'); }
        const key = await requestKey();
        if (!key) return false;
        staged.create();
        input.offset = 0;
        const output = staged.open();
        try { await decryptBackup(input, output, fileSize, key); }
        finally { output.close(); }
      } else if (!isSQLiteHeader(header) || fileSize > maximumBackupBytes) throw new LocalDataError('backupFormatError');
    } finally { input.close(); }
    if (!staged.exists) await selected.move(staged);
    else selected.delete();

    return restoreValidatedFile(folder, staged, confirm, beforeReplace);
  });
}

export function restoreLocalRecovery(file: File, confirm: (summary: BackupSummary) => Promise<boolean>, beforeReplace: () => Promise<void>) {
  if (!localRecoveryFiles().some((entry) => entry.uri === file.uri)) throw Error('Unknown recovery file.');
  return withBackupFolder(async (folder) => {
    requireBackupSpace(file.size * 2);
    const staged = new File(folder, 'source.sqlite');
    await file.copy(staged);
    const restored = await restoreValidatedFile(folder, staged, confirm, beforeReplace);
    if (restored && file.exists) file.delete();
    return restored;
  });
}

async function restoreValidatedFile(folder: Directory, staged: File, confirm: (summary: BackupSummary) => Promise<boolean>,
  beforeReplace: () => Promise<void>) {
  const source = await openDatabaseAsync(staged.name, { useNewConnection: true }, folder.uri);
  try {
    await source.execAsync('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
    const version = await backupVersion(source);
    const reference = await openDatabaseAsync('schema.sqlite', { useNewConnection: true }, folder.uri);
    try {
      await migrate(reference, version);
      await validateBackup(source, reference);
    } finally { await reference.closeAsync(); }
    await source.execAsync('PRAGMA query_only=OFF; PRAGMA trusted_schema=ON');
    if (version < currentSchemaVersion) await migrate(source);
    await source.runAsync(`UPDATE trips SET paused_at=COALESCE(paused_at,?),task_error_at=NULL,
      anchor_lat=NULL,anchor_lng=NULL,anchor_accuracy=NULL,footprint='[]' WHERE ended_at IS NULL`, Date.now());
    await source.execAsync(`UPDATE gps_runtime SET paused=1,error=NULL,detached_path='{}' WHERE id=1;
      DELETE FROM preferences WHERE key IN ('localGpsNoticesSince', 'lastAtlasVisitAt')
        OR (key='firstTracePending' AND EXISTS (SELECT 1 FROM cells));
      PRAGMA application_id=0`);
    await resetDiscoveryReview(source);
    await assertIntegrity(source);
    const details = await backupSummary(source, version);
    const live = await database();
    requireBackupSpace(sqliteDiskBytes(live) + staged.size * 2);
    if (!(await confirm(details))) return false;
    await beforeReplace();
    await queueDatabaseUse(async (dest) => {
      if (await dest.getFirstAsync('SELECT 1 FROM trips WHERE ended_at IS NULL')) throw Error('An expedition is still open.');
      requireBackupSpace(sqliteDiskBytes(dest) + staged.size * 2);
      recovery.create({ idempotent: true, intermediates: true });
      const name = `before-${randomUUID()}.sqlite`;
      const previous = await snapshotDatabase(dest, recovery, name, true);
      let canRemove = false;
      try {
        await restoreSnapshot(source, dest, () => assertIntegrity(dest), async () => {
          const rollback = await openDatabaseAsync(previous.name, { useNewConnection: true }, recovery.uri);
          try {
            await rollback.execAsync('PRAGMA application_id=0');
            await backupDatabaseAsync({ sourceDatabase: rollback, destDatabase: dest });
            await assertIntegrity(dest);
          } finally { await rollback.closeAsync(); }
          canRemove = true;
        });
        canRemove = true;
      } finally { if (canRemove && previous.exists) previous.delete(); }
    });
    return true;
  } finally { await source.closeAsync(); }
}

async function pickAndroidFolder() {
  try { return await Directory.pickDirectoryAsync(); }
  catch (error) {
    if (directoryPickerCancelled(error)) return null;
    throw error;
  }
}
