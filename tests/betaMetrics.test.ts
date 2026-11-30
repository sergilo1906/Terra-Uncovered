/// <reference types="node" />
// Provem el consentiment, les finestres de retenció i l'esborrat amb SQLite real.
import type { BetaCounts } from '../src/services/betaMetrics';
import { getBuiltinModule } from 'node:process';

let openedDatabase: import('node:sqlite').DatabaseSync | undefined;
jest.doMock('expo-constants', () => ({ __esModule: true,
  default: { expoConfig: { version: '1.0.2', android: { versionCode: 3 }, extra: { betaMetrics: true } } } }));
jest.doMock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.doMock('expo-file-system', () => ({ File: class { get exists() { return !!openedDatabase; } }, Paths: { document: 'private' } }));
jest.doMock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    const { DatabaseSync } = getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
    const db = openedDatabase = new DatabaseSync(':memory:');
    type Args = import('node:sqlite').SQLInputValue[];
    return {
      execAsync: async (sql: string) => db.exec(sql),
      runAsync: async (sql: string, ...args: Args) => db.prepare(sql).run(...args),
      getFirstAsync: async (sql: string, ...args: Args) => db.prepare(sql).get(...args) ?? null,
      getAllAsync: async (sql: string, ...args: Args) => db.prepare(sql).all(...args),
      closeAsync: async () => db.close(),
    };
  },
}));

const runtime = globalThis as typeof globalThis & { __DEV__: boolean };
const development = runtime.__DEV__;
runtime.__DEV__ = false;
const { enableBetaMetrics, eraseBetaMetrics, readBetaReport, recordBeta, recordBetaBatch } =
  jest.requireActual<typeof import('../src/services/betaMetrics')>('../src/services/betaMetrics');
runtime.__DEV__ = development;

const start = 1_798_000_000_000;
const dayMs = 86_400_000;

beforeEach(async () => { await eraseBetaMetrics(); });
afterAll(() => { openedDatabase?.close(); });

test('only opt-in activity within the study enters the aggregate preview', async () => {
  await recordBeta({ open: 8, received: 5 }, start - 1);
  expect(await readBetaReport(start)).toBeNull();
  await enableBetaMetrics(start);
  await enableBetaMetrics(start + 1);
  await recordBeta({ movement: 5, cells: 3 }, start - 1);
  await recordBetaBatch([
    { at: start + dayMs + 100, counts: { received: 9, fix: 2, cells: 3, movement: 1, background: 1 } },
    { at: start + dayMs + 100, counts: { received: 2, movement: 3, background: 2 } },
    { at: start + 7 * dayMs, counts: { open: 1, movement: 1, background: 1, landmarks: 1, awards: 1 } },
    { at: start + 31 * dayMs, counts: { received: 6, open: 1, movement: 1 } },
  ]);
  expect((await readBetaReport(start + dayMs))?.retention[0]).toEqual({ day: 1, active: null, passive: null, combined: null });
  const report = await readBetaReport(start + 31 * dayMs);
  expect(report?.retention).toEqual([
    { day: 1, active: false, passive: true, combined: true },
    { day: 7, active: true, passive: false, combined: true },
    { day: 14, active: false, passive: false, combined: false },
    { day: 30, active: false, passive: false, combined: false },
  ]);
  expect(report?.totals).toEqual({ opens: 2, validMovementDays: 2, receivedLocations: 11,
    processedFixBatches: 2, newCells: 3, landmarks: 1, awards: 1 });
});

test('an arbitrary payload cannot export personal fields and revocation clears old days', async () => {
  await enableBetaMetrics(start);
  await Promise.all([
    recordBeta({ trackingError: 1, gpsDisabled: -1 }, start + 100),
    recordBeta({ trackingError: 2, latitude: '28.1', photo: 'private-secret', received: Number.NaN } as BetaCounts, start + 100),
  ]);
  const report = await readBetaReport(start + dayMs);
  expect(report?.issues.tracking).toBe(3);
  expect(report?.totals.receivedLocations).toBe(0);
  expect(JSON.stringify(report)).not.toMatch(/latitude|longitude|private-secret|started_at|1798000000000/);
  await eraseBetaMetrics();
  await recordBeta({ open: 10, cells: 100 }, start + 200);
  expect(await readBetaReport(start + dayMs)).toBeNull();
  expect(openedDatabase?.prepare('SELECT count(*) AS total FROM beta_counts').get()?.total).toBe(0);
  await enableBetaMetrics(start + dayMs);
  expect((await readBetaReport(start + dayMs + 1))?.totals).toMatchObject({ opens: 1, newCells: 0 });
});

test('a different native build stops measurement without changing the prior snapshot', async () => {
  await enableBetaMetrics(start);
  openedDatabase?.exec("UPDATE beta_study SET build='2' WHERE id=1");
  await recordBeta({ received: 10, movement: 2, open: 1 }, start + dayMs);
  const report = await readBetaReport(start + 2 * dayMs);
  expect(report).toMatchObject({ build: '2', buildChanged: true, completedDays: null, totals: { opens: 1, validMovementDays: 0 } });
  expect(report?.retention.every(({ combined }) => combined === null)).toBe(true);
});
