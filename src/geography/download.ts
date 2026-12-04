// Manté els encàrrecs públics en una base separada del progrés personal.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { AppState } from 'react-native';
import { LocalDataError, localDataFailure } from '../database/failures';
import { catalogManifest, installPackage, packageStatus, type CatalogKind } from './catalog';
import { catalogAddress } from './distribution';

export type CatalogTransfer = {
  code: string;
  kind: CatalogKind;
  mode: 'automatic' | 'manual' | 'external';
  state: 'waiting' | 'downloading' | 'checking' | 'failed' | 'cancelled';
  id: string;
  hash: string;
  total: number;
  received: number;
  failures: number;
  retryAt: number;
  problem?: 'storageFull' | 'interrupted' | 'invalid';
};

const folder = new Directory(Paths.cache, 'terra-catalog-transfers');
const listeners = new Set<() => void>();
const jobs = new Map<string, CatalogTransfer>();
const active = new Map<string, { controller: AbortController; work: Promise<void> }>();
const cancelling = new Set<string>();
let snapshot: CatalogTransfer[] = [];
let store: Promise<SQLiteDatabase> | undefined;
const keyOf = (kind: CatalogKind, code: string) => `${kind}:${code}`;

function publish(job: CatalogTransfer | null, key: string) {
  if (job) jobs.set(key, job);
  else jobs.delete(key);
  snapshot = [...jobs.values()];
  for (const listener of listeners) listener();
}

export function loadCatalogTransfers() {
  store ??= (async () => {
    const db = await openDatabaseAsync('terra-catalog-transfers.db');
    await db.execAsync('CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
    const rows = await db.getAllAsync<{ id: string; data: string }>('SELECT id,data FROM jobs ORDER BY rowid');
    for (const row of rows) {
      let job: CatalogTransfer;
      try { job = JSON.parse(row.data) as CatalogTransfer; } catch { continue; }
      if (!job || keyOf(job.kind, job.code) !== row.id || !transferFile(job)) continue;
      const activeBefore = job.state === 'checking' || job.state === 'downloading';
      publish(activeBefore ? { ...job, state: 'waiting', received: 0 } : job, row.id);
    }
    return db;
  })().catch((error: unknown) => { store = undefined; throw error; });
  return store;
}

export function catalogTransfers() { return snapshot; }
export function subscribeCatalogTransfers(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function save(job: CatalogTransfer) {
  const key = keyOf(job.kind, job.code);
  await (await loadCatalogTransfers()).runAsync('INSERT OR REPLACE INTO jobs VALUES (?,?)', key, JSON.stringify(job));
  publish(job, key);
}

async function forget(key: string) {
  await (await loadCatalogTransfers()).runAsync('DELETE FROM jobs WHERE id=?', key);
  publish(null, key);
}

export async function manualCatalogTransfers() {
  await loadCatalogTransfers();
  return snapshot.filter((job) => job.mode === 'manual' && job.state !== 'cancelled' && job.retryAt <= Date.now());
}

export async function automaticCatalogAllowed(code: string, kind: CatalogKind) {
  await loadCatalogTransfers();
  const job = jobs.get(keyOf(kind, code));
  return !job || job.state !== 'cancelled' &&
    (job.hash !== catalogManifest(kind).packs[code]?.sha256 || job.retryAt <= Date.now());
}

export async function pruneCatalogStaging() {
  await loadCatalogTransfers();
  if (!folder.exists) return;
  const live = new Set([...jobs.values()].map((job) => transferFile(job)?.uri));
  for (const file of folder.list()) {
    if (file instanceof File && /^[a-f0-9-]{36}\.part$/.test(file.name) && !live.has(file.uri)) file.delete();
  }
}

export async function cancelCatalogTransfer(code: string, kind: CatalogKind) {
  await loadCatalogTransfers();
  const key = keyOf(kind, code);
  const entry = catalogManifest(kind).packs[code];
  const job = jobs.get(key) ?? (entry ? {
    code, kind, mode: 'automatic' as const, state: 'waiting' as const, id: randomUUID(),
    hash: entry.sha256, total: entry.bytes, received: 0, failures: 0, retryAt: 0,
  } : undefined);
  if (!job || cancelling.has(key)) return;
  const running = active.get(key);
  const cancelled = { ...job, state: 'cancelled' as const, received: 0 };
  cancelling.add(key);
  try {
    publish(cancelled, key);
    running?.controller.abort();
    // Qualsevol escriptura de la feina acaba abans de confirmar la cancel·lació.
    await running?.work.catch(() => undefined);
    await save(cancelled);
    const partial = transferFile(job);
    if (partial?.exists) partial.delete();
  } finally { cancelling.delete(key); }
}

export async function clearCatalogTransfers() {
  await loadCatalogTransfers();
  const running = [...active.values()];
  for (const item of running) item.controller.abort();
  await Promise.allSettled(running.map(({ work }) => work));
  await (await loadCatalogTransfers()).execAsync('DELETE FROM jobs');
  for (const key of jobs.keys()) publish(null, key);
  if (folder.exists) folder.delete();
}

function transferFile(job: CatalogTransfer) {
  if (/^[a-f0-9-]{36}$/.test(job.id)) return new File(folder, `${job.id}.part`);
}

type Options = { signal?: AbortSignal; progress?: (received: number, total: number) => void; mode?: CatalogTransfer['mode'] };

export function downloadGeographicPack(code: string, address: string, kind: CatalogKind = 'geography', options?: Options) {
  const key = keyOf(kind, code);
  if (cancelling.has(key)) return Promise.reject(Error('Catalog interrupted.'));
  const current = active.get(key);
  if (current) return current.work;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options?.signal?.aborted) abort();
  options?.signal?.addEventListener('abort', abort);
  const state = AppState.addEventListener('change', (next) => { if (next === 'background') abort(); });
  const work = perform(code, address, kind, controller.signal, options)
    .finally(() => { state.remove(); options?.signal?.removeEventListener('abort', abort); active.delete(key); });
  active.set(key, { controller, work });
  return work;
}

async function perform(code: string, address: string, kind: CatalogKind, signal: AbortSignal, options?: Options) {
  const entry = catalogManifest(kind).packs[code];
  const url = new URL(address);
  if (!entry || url.protocol !== 'https:' || url.username || url.password || signal.aborted) throw Error('Invalid catalog request.');
  await loadCatalogTransfers();
  if (signal.aborted) throw Error('Catalog interrupted.');
  const key = keyOf(kind, code);
  if (['installed', 'bundled'].includes(packageStatus(code, kind))) { await forget(key); return; }
  const previous = jobs.get(key);
  const mode = options?.mode ?? (catalogAddress(kind, code, entry.file) === address ? 'manual' : 'external');
  const resumable = previous?.hash === entry.sha256 && previous.state !== 'cancelled';
  const job: CatalogTransfer = {
    code, kind, mode, id: resumable ? previous.id : randomUUID(), hash: entry.sha256, total: entry.bytes,
    received: 0, state: 'waiting', failures: resumable ? previous.failures : 0, retryAt: 0,
  };
  await save(job);
  const file = transferFile(job)!;
  try {
    if (signal.aborted) throw Error('Catalog interrupted.');
    const complete = file.exists && file.size === entry.bytes;
    if (Paths.availableDiskSpace < entry.bytes * (complete ? 1 : 2) + 16_777_216) throw new LocalDataError('storageFull');
    folder.create({ idempotent: true, intermediates: true });
    // Si el sistema es va aturar després de rebre l'últim bloc, només queda verificar-lo.
    if (!complete) {
      if (file.exists) file.delete();
      await save({ ...job, state: 'downloading' });
      await receive(url.href, file, entry.bytes, signal, (received) => {
        if (jobs.get(key)?.state !== 'cancelled') publish({ ...job, state: 'downloading', received }, key);
        options?.progress?.(received, entry.bytes);
      });
    }
    if (signal.aborted) throw Error('Catalog interrupted.');
    await save({ ...job, state: 'checking', received: entry.bytes });
    if (signal.aborted) throw Error('Catalog interrupted.');
    await installPackage(code, file, kind, signal);
    await forget(key);
  } catch (error) {
    if (!cancelling.has(key)) {
      const paused = signal.aborted;
      const failures = job.failures + Number(!paused);
      const problem = localDataFailure(error) === 'storageFull' ? 'storageFull' : paused ? 'interrupted' : 'invalid';
      await save({ ...job, state: paused ? 'waiting' : 'failed', problem, failures,
        retryAt: paused ? 0 : Date.now() + Math.min(1_800_000, 30_000 * 2 ** Math.min(failures - 1, 6)) });
    }
    throw error;
  } finally {
    // Si només hem pausat una verificació, conservem els bytes complets per al següent intent.
    if (file.exists && (!signal.aborted || cancelling.has(key) || file.size !== entry.bytes)) file.delete();
  }
}

async function receive(address: string, file: File, total: number, signal: AbortSignal, progress: (bytes: number) => void) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();
  const deadline = setTimeout(abort, 90_000);
  try {
    const response = await fetch(address, { signal: controller.signal, redirect: 'error', credentials: 'omit' });
    const length = response.headers.get('content-length');
    if (!response.ok || !response.body || (length && Number(length) !== total)) throw Error('Invalid catalog response.');
    const reader = response.body.getReader();
    try {
      file.create();
      const handle = file.open();
      try {
        let received = 0;
        let progressAt = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value.length;
          if (received > total) throw Error('Catalog exceeds its manifest length.');
          await handle.writeBytes(value);
          if (received - progressAt >= 262_144 || received === total) {
            progressAt = received;
            progress(received);
          }
        }
        if (received !== total) throw Error('Incomplete catalog.');
      } finally { handle.close(); }
    } finally { await reader.cancel().catch(() => undefined); }
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener('abort', abort);
    controller.abort();
  }
}
