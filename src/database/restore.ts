// SQLite aplica la còpia en una transacció. Si la verificació falla, tornem a la còpia anterior.
import { backupDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

export async function restoreSnapshot(sourceDatabase: SQLiteDatabase, destDatabase: SQLiteDatabase,
  verify: () => Promise<void>, rollback: () => Promise<void>) {
  try {
    await backupDatabaseAsync({ sourceDatabase, destDatabase });
    await verify();
  } catch (error) {
    await rollback();
    throw error;
  }
}
