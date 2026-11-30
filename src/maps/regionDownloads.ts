// Desa tesel·les autoritzades en un MBTiles local. MapLibre el pot llegir sense servidor.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { gzipSync } from 'fflate';
import { AppState } from 'react-native';
import { LocalDataError } from '../database/failures';
import { atomicWrite } from '../database/transaction';
import type { Bounds } from '../types/exploration';
import {
  boundsContain, maxOfflineTileBytes, mbtilesRow, offlineByteLimit, offlineMapAgent, offlineMapProvider,
  offlineTileKey, offlineTransferBudget, openFreeMapRevision, planOfflineTiles, type OfflineTile,
} from './offlineRegion';

type RegionPlan = { name: string; bounds: Bounds; zoom: number; edition: string; layers: string; replaces?: string };
type RegionProgress = { tiles: number; received: number };
export type OfflineRegion = Omit<RegionPlan, 'layers' | 'replaces'> & {
  id: string; uri: string; bytes: number; received: number; tiles: number; total: number; ready: boolean;
};
export type OfflineEstimate = { plan: RegionPlan; estimatedBytes: number; sample: { tile: OfflineTile; bytes: Uint8Array } };

const directory = new Directory(Paths.document, 'terra-maps');
const listeners = new Set<() => void>();
let regions: OfflineRegion[] = [];
let reading: Promise<OfflineRegion[]> | undefined;
let running: { id: string; cancellation: AbortController } | undefined;
const idPattern = /^[a-f0-9-]{36}$/;
const diskReserve = 16 * 1_048_576;
const schema = `
  PRAGMA journal_mode=DELETE;
  CREATE TABLE IF NOT EXISTS metadata (name TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS tiles (
    zoom_level INTEGER NOT NULL, tile_column INTEGER NOT NULL, tile_row INTEGER NOT NULL,
    tile_data BLOB NOT NULL, received INTEGER NOT NULL,
    PRIMARY KEY(zoom_level,tile_column,tile_row)
  ) WITHOUT ROWID;
`;

const filename = (id: string, ready: boolean) => `${id}.mbtiles${ready ? '' : '.part'}`;

export function offlineRegions() { return regions; }
export function subscribeOfflineRegions(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(list: OfflineRegion[]) {
  regions = list;
  for (const listener of listeners) listener();
}

export function loadOfflineRegions() {
  reading ??= (async () => {
    const result: OfflineRegion[] = [];
    if (directory.exists) for (const file of directory.list()) {
      if (!(file instanceof File)) continue;
      const match = /^([a-f0-9-]{36})\.mbtiles(\.part)?$/.exec(file.name);
      if (!match) continue;
      const ready = !match[2];
      let db: SQLiteDatabase | undefined;
      try {
        db = await openDatabaseAsync(file.name, { useNewConnection: true }, directory.uri);
        await db.execAsync('PRAGMA query_only=ON');
        const { plan, tiles } = await readPlan(db);
        const row = (ready && await readFinishedProgress(db, tiles.length)) || await countTiles(db);
        if (!ready || row.tiles === tiles.length) result.push(view(plan, match[1], ready, row, file, tiles.length));
      } catch { /* Es conserva el fitxer. La ruta principal pot continuar amb l'atles mundial. */ }
      finally { await db?.closeAsync().catch(() => undefined); }
    }
    publish(result.sort((a, b) => a.name.localeCompare(b.name) || Number(b.ready) - Number(a.ready)));
    return result;
  })().finally(() => { reading = undefined; });
  return reading;
}

export function offlineRegionAt(items: OfflineRegion[], center: readonly [number, number]) {
  return items.filter((region) => region.ready && boundsContain(region.bounds, center))
    .sort((a, b) => b.zoom - a.zoom || b.edition.localeCompare(a.edition))[0];
}

export function offlineMapDiskUsage() {
  if (!directory.exists) return { downloaded: 0, temporary: 0 };
  return directory.list().reduce((total, file) => {
    if (file instanceof File) total[file.name.endsWith('.mbtiles') ? 'downloaded' : 'temporary'] += file.size;
    return total;
  }, { downloaded: 0, temporary: 0 });
}

function view(plan: RegionPlan, id: string, ready: boolean, row: RegionProgress, file: File, total: number): OfflineRegion {
  const { name, bounds, zoom, edition } = plan;
  return { id, name, bounds, zoom, edition, uri: file.uri, bytes: file.size, ...row, ready, total };
}

async function countTiles(db: SQLiteDatabase) {
  return (await db.getFirstAsync<RegionProgress>(
    'SELECT COUNT(*) AS tiles, COALESCE(SUM(received),0) AS received FROM tiles'))!;
}

async function readFinishedProgress(db: SQLiteDatabase, total: number) {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM metadata WHERE name='terraBytes'");
  const received = Number(row?.value);
  if (Number.isSafeInteger(received) && received >= 0 && received <= offlineByteLimit) return { tiles: total, received };
}

async function readPlan(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM metadata WHERE name='terraPlan'");
  if (!row) throw Error('Missing offline region metadata.');
  const value = JSON.parse(row.value) as RegionPlan;
  const tiles = planOfflineTiles(value.bounds, value.zoom);
  if (!tiles || !/^\d{8}_\d{6}_pt$/.test(value.edition) ||
    typeof value.name !== 'string' || !value.name.length || value.name.length > 100 ||
    typeof value.layers !== 'string' || value.layers.length > 90_000 ||
    value.replaces && !idPattern.test(value.replaces)) throw Error('Invalid offline region metadata.');
  return { plan: value, tiles };
}

async function providerEdition(edition: string, signal: AbortSignal) {
  const response = await request(`${offlineMapProvider}/planet/${edition}`, signal, 100_000);
  const tileJSON = JSON.parse(new TextDecoder().decode(response)) as { tiles?: string[]; vector_layers?: unknown[]; maxzoom?: number };
  const revision = openFreeMapRevision(tileJSON.tiles?.[0]);
  if (!revision || edition !== 'latest' && edition !== revision || !Array.isArray(tileJSON.vector_layers) || tileJSON.maxzoom !== 14) {
    throw Error('OpenFreeMap revision unavailable.');
  }
  return { edition: revision, layers: JSON.stringify({ vector_layers: tileJSON.vector_layers }) };
}

// Només fem una petició de mostra després que l'usuari l'hagi demanat. La mateixa tesel·la entra al paquet.
export async function estimateOfflineRegion(name: string, bounds: Bounds, zoom: number, signal: AbortSignal, replaces?: string) {
  const tiles = planOfflineTiles(bounds, zoom);
  if (!tiles) throw Error('Offline region exceeds the tile limit.');
  const version = await providerEdition('latest', signal);
  const detail = tiles.filter((tile) => tile.z === zoom);
  const tile = detail[Math.floor(detail.length / 2)];
  const bytes = await request(tileAddress(version.edition, tile), signal, maxOfflineTileBytes, true);
  return { plan: { name: name.trim().slice(0, 100) || 'Atlas', bounds, zoom, ...version, replaces },
    estimatedBytes: bytes.length * tiles.length, sample: { tile, bytes } };
}

export function downloadOfflineRegion(estimate: OfflineEstimate | { id: string }) {
  if (running) throw Error('An offline region is already being processed.');
  const id = 'id' in estimate ? estimate.id : randomUUID();
  if (!idPattern.test(id)) throw Error('Invalid offline region ID.');
  const cancellation = new AbortController();
  running = { id, cancellation };
  const state = AppState.addEventListener('change', (value) => { if (value === 'background') cancellation.abort(); });
  return saveRegion(id, 'plan' in estimate ? estimate : undefined, cancellation.signal).finally(async () => {
    state.remove();
    running = undefined;
    await loadOfflineRegions().catch(() => undefined);
  });
}

export function pauseOfflineRegion(id: string) {
  if (running?.id === id) running.cancellation.abort();
}

export function activeOfflineRegion() { return running?.id; }

export async function removeOfflineRegion(id: string, ready: boolean) {
  if (!idPattern.test(id) || running?.id === id) return;
  const file = new File(directory, filename(id, ready));
  if (file.exists) file.delete();
  await loadOfflineRegions();
}

async function saveRegion(id: string, fresh: OfflineEstimate | undefined, signal: AbortSignal) {
  const staging = new File(directory, filename(id, false));
  if (!fresh && !staging.exists) throw Error('Missing regional download.');
  if (Paths.availableDiskSpace < diskReserve + (fresh ? offlineByteLimit : 512 * 1024)) throw new LocalDataError('storageFull');
  directory.create({ idempotent: true, intermediates: true });
  const db = await openDatabaseAsync(staging.name, { useNewConnection: true }, directory.uri);
  let plan: RegionPlan;
  try {
    await db.execAsync(schema);
    const details = fresh ? { plan: fresh.plan, tiles: planOfflineTiles(fresh.plan.bounds, fresh.plan.zoom)! } : await readPlan(db);
    plan = details.plan;
    const { tiles } = details;
    if (fresh) {
      const metadata = { name: plan.name, description: 'OpenFreeMap · OpenStreetMap', type: 'baselayer', format: 'pbf',
        minzoom: '0', maxzoom: String(plan.zoom), bounds: [plan.bounds.west, plan.bounds.south, plan.bounds.east, plan.bounds.north].join(','),
        json: plan.layers, terraPlan: JSON.stringify(plan) };
      await atomicWrite(db, async (transaction) => {
        for (const [key, value] of Object.entries(metadata)) await transaction.runAsync('INSERT INTO metadata VALUES (?,?)', key, value);
        await addTile(transaction, fresh.sample.tile, fresh.sample.bytes);
      });
    }
    const stored = await db.getAllAsync<{ z: number; x: number; row: number }>(
      'SELECT zoom_level AS z,tile_column AS x,tile_row AS row FROM tiles');
    const completed = new Set(stored.map(({ z, x, row }) => offlineTileKey({ z, x, y: 2 ** z - 1 - row })));
    let { tiles: count, received } = await countTiles(db);
    const update = () => publish([...regions.filter((region) => region.id !== id), view(plan, id, false, { tiles: count, received }, staging, tiles.length)]);
    update();
    for (const tile of tiles) {
      if (completed.has(offlineTileKey(tile))) continue;
      if (signal.aborted) return false;
      if (received > offlineTransferBudget) throw Error('Offline download has reached its byte limit.');
      if (Paths.availableDiskSpace < diskReserve + maxOfflineTileBytes) throw new LocalDataError('storageFull');
      const bytes = await request(tileAddress(plan.edition, tile), signal, maxOfflineTileBytes, true);
      if (received + bytes.length > offlineByteLimit) throw Error('Offline download is too large.');
      await addTile(db, tile, bytes);
      received += bytes.length;
      count++;
      if (count % 5 === 0 || count === tiles.length) update();
    }
    if (count !== tiles.length || (await db.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check'))?.quick_check !== 'ok') {
      throw Error('Incomplete offline map.');
    }
    // La llista dels mapes instal·lats no ha de tornar a recórrer els BLOB de cada paquet.
    await db.runAsync('INSERT OR REPLACE INTO metadata VALUES (?,?)', 'terraBytes', String(received));
  } catch (error) { if (signal.aborted) return false; throw error; }
  finally { await db.closeAsync(); }
  if (signal.aborted) return false;
  await staging.move(new File(directory, filename(id, true)));
  if (plan.replaces && plan.replaces !== id) {
    const old = new File(directory, filename(plan.replaces, true));
    if (old.exists) old.delete();
  }
  return true;
}

function tileAddress(edition: string, tile: OfflineTile) {
  return `${offlineMapProvider}/planet/${edition}/${offlineTileKey(tile)}.pbf`;
}

async function addTile(db: SQLiteDatabase, tile: OfflineTile, bytes: Uint8Array) {
  // Les tesel·les vectorials de l'especificació MBTiles es desen amb gzip.
  const packed = bytes[0] === 0x1f && bytes[1] === 0x8b ? bytes : gzipSync(bytes, { level: 3 });
  await db.runAsync('INSERT INTO tiles VALUES (?,?,?,?,?)', tile.z, tile.x, mbtilesRow(tile), packed, bytes.length);
}

async function request(url: string, signal: AbortSignal, limit: number, tile = false) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  if (signal.aborted) abort();
  const timer = setTimeout(abort, 25_000);
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'error', credentials: 'omit',
      headers: { 'User-Agent': offlineMapAgent, 'Accept-Encoding': 'identity' } });
    if (tile && response.status === 204) return new Uint8Array();
    const mime = response.headers.get('content-type') ?? '';
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit ||
      tile && !/mapbox-vector-tile|protobuf|octet-stream/i.test(mime)) throw Error('Invalid offline map response.');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > limit) throw Error('Offline document exceeds its byte limit.');
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => undefined); }
    const buffer = new Uint8Array(length);
    let position = 0;
    for (const chunk of chunks) { buffer.set(chunk, position); position += chunk.length; }
    return buffer;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    controller.abort();
  }
}
