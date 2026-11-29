// Obre SQLite i organitza les escriptures de les bases real i de simulació.
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { ExplorationScope } from '../types/exploration';
import { migrate } from './schema';
import { atomicWrite } from './transaction';

const connections = new Map<ExplorationScope, Promise<SQLiteDatabase>>();
const pendingWrites = new Map<ExplorationScope, Promise<unknown>>();

function filename(scope: ExplorationScope) {
  return scope === 'simulation' ? 'terra-uncovered-simulation.db' : 'terra-uncovered.db';
}

async function initialize(scope: ExplorationScope) {
  if (scope === 'simulation' && !__DEV__) throw new Error('Simulation is available in development builds.');
  const db = await openDatabaseAsync(filename(scope));
  try {
    await migrate(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
}

export function database(scope: ExplorationScope = 'real') {
  let connection = connections.get(scope);
  if (!connection) {
    connection = initialize(scope).catch((error) => {
      connections.delete(scope);
      throw error;
    });
    connections.set(scope, connection);
  }
  return connection;
}

// Llegeix l'últim estat confirmat, inclosos els canvis que acaba de fer un altre context de GPS.
export async function withFreshDatabase<T>(callback: (db: SQLiteDatabase) => Promise<T>, scope: ExplorationScope) {
  await database(scope);
  const db = await openDatabaseAsync(filename(scope), { useNewConnection: true });
  try {
    return await callback(db);
  } finally {
    await db.closeAsync();
  }
}

// Serialitza les escriptures i les substitucions completes. La còpia SQLite ja és una transacció.
export function queueDatabaseUse<T>(callback: (db: SQLiteDatabase) => Promise<T>, scope: ExplorationScope = 'real'): Promise<T> {
  const operation = (pendingWrites.get(scope) ?? Promise.resolve())
    .then(() => withFreshDatabase(callback, scope));
  pendingWrites.set(scope, operation.catch(() => undefined));
  return operation;
}

export function write<T>(callback: (db: SQLiteDatabase) => Promise<T>, scope: ExplorationScope = 'real'): Promise<T> {
  return queueDatabaseUse((db) => atomicWrite(db, callback), scope);
}
