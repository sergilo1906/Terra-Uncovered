// Executa una escriptura SQLite completa o desfà els canvis si falla.
import type { SQLiteDatabase } from 'expo-sqlite';

export async function atomicWrite<T>(db: SQLiteDatabase, work: (db: SQLiteDatabase) => Promise<T>) {
  // Agafa el bloqueig abans de llegir les visites. També protegeix l'escriptura si hi ha dos processos de JavaScript.
  await db.execAsync('PRAGMA busy_timeout = 2500; PRAGMA foreign_keys = ON; BEGIN IMMEDIATE');
  try {
    const result = await work(db);
    await db.execAsync('COMMIT');
    return result;
  } catch (error) {
    // SQLITE_FULL i algunes interrupcions poden haver desfet la transacció al motor.
    await db.execAsync('ROLLBACK').catch(() => undefined);
    throw error;
  }
}
