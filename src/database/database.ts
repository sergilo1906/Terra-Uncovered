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
    await db.closeAsync();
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

export function write<T>(callback: (db: SQLiteDatabase) => Promise<T>, scope: ExplorationScope = 'real'): Promise<T> {
  const operation = (pendingWrites.get(scope) ?? Promise.resolve()).then(async () => {
    await database(scope);
    const db = await openDatabaseAsync(filename(scope), { useNewConnection: true });
    try {
      return await atomicWrite(db, callback);
    } finally {
      await db.closeAsync();
    }
  });
  pendingWrites.set(scope, operation.catch(() => undefined));
  return operation;
}
