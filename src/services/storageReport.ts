// Mesura els espais que podem identificar sense llegir ni copiar l'historial GPS.
import { Directory, Paths } from 'expo-file-system';
import { database, queueDatabaseUse } from '../database/database';
import { catalogDiskUsage, pruneCatalogIncoming } from '../geography/catalog';
import { pruneCatalogStaging } from '../geography/download';
import { mapCacheBytes } from '../maps/mapCache';
import { offlineMapDiskUsage } from '../maps/regionDownloads';
import { scheduledBackupBytes } from './backupSchedule';
import { localRecoveryFiles, removeTemporaryBackups, sqliteDiskBytes, temporaryBackupBytes } from './localBackup';
import { pruneShareExports } from './shareExports';

export async function storageReport() {
  const db = await database();
  // SQLite llegeix la mida del text directament del registre sense carregar la fotografia.
  const photos = await db.getFirstAsync<{ bytes: number }>(
    'SELECT COALESCE(SUM(octet_length(base64)),0) AS bytes FROM trip_photos');
  const personal = sqliteDiskBytes(db);
  const catalogs = catalogDiskUsage();
  const maps = offlineMapDiskUsage();
  const cache = await mapCacheBytes().catch(() => undefined);
  const folderBytes = (name: string) => {
    const folder = new Directory(Paths.cache, name);
    return folder.exists ? folder.size ?? 0 : 0;
  };
  const disposable = temporaryBackupBytes() + folderBytes('terra-catalog-transfers') + folderBytes('terra-share') + catalogs.temporary;
  const backups = scheduledBackupBytes() + localRecoveryFiles().reduce((total, file) => total + file.size, 0);
  return { personal, photos: photos?.bytes ?? 0, catalogs, maps, cache, disposable, backups, free: Paths.availableDiskSpace,
    total: personal + catalogs.downloaded + catalogs.embedded + maps.downloaded + maps.temporary + (cache ?? 0) + disposable + backups };
}

export async function cleanWorkingFiles() {
  // La còpia activa i les descàrregues pendents conserven els seus fitxers. SQLite administra el WAL.
  removeTemporaryBackups();
  pruneShareExports();
  await pruneCatalogStaging();
  pruneCatalogIncoming();
  await queueDatabaseUse((db) => db.getFirstAsync('PRAGMA wal_checkpoint(PASSIVE)'));
}
