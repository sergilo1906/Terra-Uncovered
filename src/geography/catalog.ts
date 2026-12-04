// Obre els fitxers públics del catàleg i consulta només els polígons propers a la mostra.
import { CryptoDigestAlgorithm, digest, randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { FeatureCollection, MultiPolygon, Point, Polygon } from 'geojson';
import { LocalDataError } from '../database/failures';
import type { Coordinate } from '../types/exploration';
import { catalogNameQuery } from '../utils/catalogNames';
import { type CatalogFile, type CatalogManifest, type Territory, type TerritoryRow, territory } from './model';
import { readNearbyPolygons } from './spatial';

export const geographyManifest = require('../../assets/geography/manifest.json') as CatalogManifest;
export const landmarkManifest = require('../../assets/landmarks/manifest.json') as Pick<CatalogManifest, 'version' | 'rulesVersion' | 'world' | 'packs' | 'equivalences' | 'sources'>;
export type CatalogKind = 'geography' | 'landmarks';
const geographicAssets = {
  world: require('../../assets/geography/world.db'),
  IRL: require('../../assets/geography/IRL.db'),
  ESP: require('../../assets/geography/ESP.db'),
};
const landmarkAssets = {
  world: require('../../assets/landmarks/world.db'),
  IRL: require('../../assets/landmarks/IRL.db'),
  ESP: require('../../assets/landmarks/ESP.db'),
};
const directory = new Directory(Paths.document, 'terra-geography');
const preparing = new Map<string, Promise<void>>();
const revisions = new Map<string, number>();

export function catalogRevision(code: string, kind: CatalogKind = 'geography') {
  return revisions.get(`${kind}:${code}`) ?? 0;
}

export function catalogManifest(kind: CatalogKind) {
  return kind === 'landmarks' ? landmarkManifest : geographyManifest;
}

function packageFile(code: string, kind: CatalogKind) {
  const manifest = catalogManifest(kind);
  const entry = code === 'world' ? manifest.world : manifest.packs[code];
  if (!entry) return null;
  const assets: Record<string, number> = kind === 'landmarks' ? landmarkAssets : geographicAssets;
  const prefix = kind === 'landmarks' ? 'places-' : '';
  const name = `${prefix}${code}-${manifest.version}-${entry.sha256.slice(0, 16)}.db`;
  return { entry, name, file: new File(directory, name), asset: assets[code], version: manifest.version,
    applicationId: kind === 'landmarks' ? 0x54504f49 : 0x54475543 };
}

export function packageStatus(code: string, kind: CatalogKind = 'geography') {
  const current = packageFile(code, kind);
  if (current?.asset !== undefined) return 'bundled';
  return current && current.file.exists && current.file.size === current.entry.bytes ? 'installed' : current ? 'available' : 'unavailable';
}

// Enumerem només els fitxers presents. La cerca no prova tots els paquets del manifest.
export function downloadedCatalogs(kind: CatalogKind) {
  if (!directory.exists) return [];
  const pattern = kind === 'geography' ? /^([A-Z0-9]{3})-\d+-[a-f0-9]{16}\.db$/ : /^places-([A-Z0-9]{3})-\d+-[a-f0-9]{16}\.db$/;
  return [...new Set(directory.list().flatMap((file) => {
    const code = pattern.exec(file.name)?.[1];
    return code && packageStatus(code, kind) === 'installed' ? [code] : [];
  }))];
}

export function catalogDiskUsage() {
  const embedded = new Set(['world', 'ESP', 'IRL'].flatMap((code) => (['geography', 'landmarks'] as const)
    .map((kind) => packageFile(code, kind)?.name)));
  const files = directory.exists ? directory.list().filter((entry): entry is File => entry instanceof File) : [];
  return files.reduce((sizes, file) => {
    if (/^(?:places-)?(?:[A-Z0-9]{3}|world)-\d+-[a-f0-9]{16}\.db$/.test(file.name)) {
      sizes[embedded.has(file.name) ? 'embedded' : 'downloaded'] += file.size;
    } else if (file.name.endsWith('.incoming')) sizes.temporary += file.size;
    return sizes;
  }, { embedded: 0, downloaded: 0, temporary: 0 });
}

export function localCatalogs(kind: CatalogKind) {
  return [...geographyManifest.embedded.filter((code) => code !== 'world'), ...downloadedCatalogs(kind)];
}

async function ensureEmbedded(assetId: number, name: string, replace: boolean) {
  let operation = preparing.get(name);
  if (!operation) {
    directory.create({ idempotent: true, intermediates: true });
    operation = importDatabaseFromAssetAsync(name, { assetId, forceOverwrite: replace }, directory.uri);
    preparing.set(name, operation);
  }
  try { await operation; }
  finally { if (preparing.get(name) === operation) preparing.delete(name); }
}

export async function readPublicCatalog<T>(code: string, read: (db: SQLiteDatabase) => Promise<T>, kind: CatalogKind = 'geography'): Promise<T | null> {
  const current = packageFile(code, kind);
  if (!current) return null;
  if ((!current.file.exists || current.file.size !== current.entry.bytes) && current.asset !== undefined) {
    await ensureEmbedded(current.asset, current.name, current.file.exists);
  }
  if (!current.file.exists || current.file.size !== current.entry.bytes) return null;
  const db = await openDatabaseAsync(current.name, { useNewConnection: true }, directory.uri);
  try {
    await db.execAsync('PRAGMA trusted_schema = OFF; PRAGMA query_only = ON');
    await checkCatalogIdentity(db, current, code);
    return await read(db);
  } finally { await db.closeAsync(); }
}

async function checkCatalogIdentity(db: SQLiteDatabase, current: { applicationId: number; version: number }, code: string) {
  const [id, version, owner] = await Promise.all([
    db.getFirstAsync<{ application_id: number }>('PRAGMA application_id'),
    db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'),
    db.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = 'country'"),
  ]);
  if (id?.application_id !== current.applicationId || version?.user_version !== current.version || owner?.value !== code) {
    throw Error('Incompatible geographic catalog.');
  }
}

async function verifyPackage(entry: CatalogFile, candidate: File) {
  if (candidate.size !== entry.bytes) throw new Error('Incorrect geographic package size.');
  const hash = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, await candidate.bytes()));
  if (Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('') !== entry.sha256) {
    throw new Error('Incorrect geographic package hash.');
  }
}

const installing = new Map<string, Promise<unknown>>();

export function pruneCatalogIncoming() {
  if (installing.size || !directory.exists) return;
  for (const file of directory.list()) {
    if (file instanceof File && /^(?:places-)?[A-Z0-9]{3}-\d+-[a-f0-9]{16}\.db(?:\.[a-f0-9-]{36})?\.incoming$/.test(file.name)) file.delete();
  }
}

export function installPackage(code: string, source: File, kind: CatalogKind = 'geography', signal?: AbortSignal) {
  return catalogFileChange(code, kind, () => installVerifiedPackage(code, source, kind, signal));
}

export function removeDownloadedCatalog(code: string, kind: CatalogKind) {
  return catalogFileChange(code, kind, async () => {
    if (!directory.exists || !/^[A-Z0-9]{3}$/.test(code) || packageFile(code, kind)?.asset !== undefined) return;
    const prefix = kind === 'landmarks' ? 'places-' : '';
    const name = new RegExp(`^${prefix}${code}-\\d+-[a-f0-9]{16}\\.db$`);
    for (const file of directory.list()) if (file instanceof File && name.test(file.name)) file.delete();
  });
}

function catalogFileChange(code: string, kind: CatalogKind, change: () => Promise<void>) {
  const key = `${kind}:${code}`;
  const operation = (installing.get(key)?.catch(() => undefined) ?? Promise.resolve())
    .then(async () => {
      try { await change(); }
      finally {
        // Reinstal·lar un paquet pot deixar el mateix estat visible i canviar les lectures pendents.
        if (catalogManifest(kind).packs[code]) revisions.set(key, catalogRevision(code, kind) + 1);
      }
    })
    .finally(() => { if (installing.get(key) === operation) installing.delete(key); });
  installing.set(key, operation);
  return operation;
}

async function installVerifiedPackage(code: string, source: File, kind: CatalogKind, signal?: AbortSignal) {
  if (signal?.aborted) throw Error('Catalog interrupted.');
  const target = packageFile(code, kind);
  if (!target || target.asset !== undefined) throw new Error('Unknown geographic package.');
  directory.create({ idempotent: true, intermediates: true });
  if (target.file.exists && target.file.size === target.entry.bytes) {
    // Un fitxer de la mateixa mida també pot estar malmès.
    try { await verifyPackage(target.entry, target.file); return; } catch { /* Passem a preparar la còpia nova. */ }
  }
  if (signal?.aborted) throw Error('Catalog interrupted.');
  if (source.size !== target.entry.bytes) throw new Error('Incorrect geographic package size.');
  if (Paths.availableDiskSpace < target.entry.bytes + 16_777_216) throw new LocalDataError('storageFull');
  // Només movem el fitxer al catàleg quan el seu hash coincideix amb el del manifest incorporat.
  const pendingName = `${target.name}.${randomUUID()}.incoming`;
  const staged = new File(directory, pendingName);
  try {
    await source.copy(staged);
    if (signal?.aborted) throw Error('Catalog interrupted.');
    await verifyPackage(target.entry, staged);
    if (signal?.aborted) throw Error('Catalog interrupted.');
    const db = await openDatabaseAsync(pendingName, { useNewConnection: true }, directory.uri);
    try {
      await db.execAsync('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
      await checkCatalogIdentity(db, target, code);
      if ((await db.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check'))?.quick_check !== 'ok') throw Error('Corrupt catalog.');
    } finally { await db.closeAsync(); }
    // Aturem la feina després de la comprovació nativa i abans d'instal·lar el fitxer.
    if (signal?.aborted) throw Error('Catalog interrupted.');
    if (target.file.exists) target.file.delete();
    await staged.move(target.file);
  } finally {
    const temporary = new File(directory, pendingName);
    if (temporary.exists) temporary.delete();
  }
}

export function catalogCandidates(code: string, point: Coordinate, horizon: number) {
  return readPublicCatalog(code, (db) => readNearbyPolygons(db, point, horizon));
}

export async function territoryEntry(id: string) {
  const [kind, code] = id.split(':');
  if (!code) return null;
  const query = (db: SQLiteDatabase) => db.getFirstAsync<TerritoryRow>('SELECT * FROM entities WHERE id=?', id);
  const row = await readPublicCatalog(kind === 'country' || kind === 'zone' ? 'world' : code, query);
  return row ? territory(row) : null;
}

export function worldZones(code: string) {
  return readPublicCatalog('world', (db) => db.getAllAsync<TerritoryRow>(
    "SELECT * FROM entities WHERE country=? AND kind='zone' ORDER BY id", code));
}

let countriesIndex: Promise<TerritoryRow[]> | undefined;
export async function worldCountries() {
  // Les entrades mundials formen part de l'APK i són compartides per la cerca i el passaport.
  countriesIndex ??= readPublicCatalog('world', (db) => db.getAllAsync<TerritoryRow>(
    "SELECT * FROM entities WHERE kind='country' ORDER BY en,id"))
    .then((rows) => rows ?? []).catch((error: unknown) => { countriesIndex = undefined; throw error; });
  return (await countriesIndex).map(territory);
}

export async function searchTerritories(term: string, country?: string) {
  const names = catalogNameQuery(term, ['en', 'es', 'name', 'id']);
  const rows = await readPublicCatalog(country ?? 'world', (db) => db.getAllAsync<TerritoryRow>(`SELECT * FROM entities
    WHERE kind NOT IN ('reference','dispute') AND ${names.where}
    ORDER BY ${names.rank},en,id LIMIT 24`, ...names.values));
  return (rows ?? []).map(territory);
}

export const directoryPageSize = 64;

export async function territoryChildren(parent: Territory, language: 'es' | 'en', offset = 0) {
  // Les zones de joc solapen divisions oficials. La relació es llegeix del catàleg i es presenta com a tal.
  const match = parent.kind === 'country' ? "json_extract(detail,'$.parent') IS NULL"
    : parent.kind === 'zone' ? "EXISTS (SELECT 1 FROM json_each(detail,'$.zones') z WHERE z.value=?) AND json_extract(detail,'$.parent') IS NULL"
    : "(json_extract(detail,'$.parent')=? OR json_extract(detail,'$.group')=?)";
  const keys = parent.kind === 'country' ? [] : parent.kind === 'zone' ? [parent.id] : [parent.id, parent.id];
  const rows = await readPublicCatalog(parent.country, (db) => db.getAllAsync<TerritoryRow>(`SELECT * FROM entities
    WHERE country=? AND kind NOT IN ('country','zone','reference','dispute') AND ${match}
    ORDER BY ${language === 'es' ? 'es' : 'en'} COLLATE NOCASE,id LIMIT ? OFFSET ?`,
  parent.country, ...keys, directoryPageSize + 1, offset));
  return rows?.map(territory) ?? [];
}

export function countryPreview(code: string) {
  return readPublicCatalog('world', async (db) => {
    const rows = await db.getAllAsync<TerritoryRow & { geometry: string }>(`SELECT e.*,p.geometry FROM preview p
      JOIN entities e ON e.id=p.id WHERE e.country=? AND e.kind IN ('country','zone')
      ORDER BY CASE e.kind WHEN 'country' THEN 0 ELSE 1 END,e.id`, code);
    return rows.map(({ geometry, ...row }) => ({ entry: territory(row), geometry: JSON.parse(geometry) as Polygon | MultiPolygon }));
  });
}

type PreviewProperties = { id: string; kind: string; en: string; es: string; area: number; color?: string;
  zones?: number; members?: string[]; reference?: string | null };

const previewColors = ['#a25341', '#2d786f', '#a7882e', '#6d5a91', '#628742', '#4676a1', '#9b5685', '#576773'];

export function catalogPreview(code: string, country = code) {
  return readPublicCatalog(code, async (db) => {
    const rows = await db.getAllAsync<TerritoryRow & { geometry: string }>(`SELECT e.*, p.geometry FROM preview p
      JOIN entities e ON e.id = p.id WHERE e.country = ?
      ORDER BY CASE e.kind WHEN 'country' THEN 0 WHEN 'zone' THEN 1 ELSE 2 END, e.id LIMIT 400`, country);
    const references = await db.getAllAsync<TerritoryRow>("SELECT * FROM entities WHERE kind = 'reference' AND country = ?", country);
    const referenceIds = new Set<string>();
    let zoneIndex = 0;
    const features: FeatureCollection<MultiPolygon | Polygon | Point, PreviewProperties>['features'] = rows.map(({ geometry, ...row }) => {
      const entry = territory(row);
      if (entry.detail.reference) referenceIds.add(entry.detail.reference);
      return { type: 'Feature', geometry: JSON.parse(geometry), properties: { id: entry.id, kind: entry.kind, en: entry.en,
        es: entry.es, area: entry.area, color: entry.kind === 'zone' ? previewColors[zoneIndex++ % previewColors.length] : undefined,
        zones: typeof entry.detail.zones === 'number' ? entry.detail.zones : undefined,
        members: entry.detail.regions, reference: entry.detail.reference } };
    });
    for (const row of references) {
      if (referenceIds.has(row.id)) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [row.lon, row.lat] },
        properties: { id: row.id, kind: row.kind, en: row.en, es: row.es, area: 0 } });
    }
    const national = rows.find(({ kind }) => kind === 'country');
    return { features: { type: 'FeatureCollection', features } as FeatureCollection<MultiPolygon | Polygon | Point, PreviewProperties>,
      center: national && [national.lon, national.lat] as [number, number] };
  });
}
