// Consulta àrees i fitxes pròximes des dels mateixos paquets públics de l'atles.
import type { SQLiteDatabase } from 'expo-sqlite';
import { readPublicCatalog } from '../geography/catalog';
import { checkBoundary } from '../geography/contains';
import type { Bounds, Coordinate, Fix } from '../types/exploration';
import { catalogNameQuery } from '../utils/catalogNames';
import { distanceMeters, radiusBounds, wrapLongitude } from '../utils/geo';

export type PlaceIcon = 'capital' | 'reference' | 'castle' | 'monument' | 'cathedral' | 'museum' | 'mountain' | 'viewpoint' | 'park' | 'town' | 'heritage';
export type PlaceCategory = 'city' | 'history' | 'architecture' | 'culture' | 'nature' | 'landscape' | 'heritage';
export type PlaceStatus = 'all' | 'visited' | 'pending' | 'info';
export interface LandmarkRow {
  id: string;
  country: string;
  name: string;
  en: string;
  es: string;
  lat: number;
  lon: number;
  icon: PlaceIcon;
  category: PlaceCategory;
  score: number;
  access: string;
  dwell: number;
  area_type: string;
  elevation: number | null;
  detail: string;
}

interface LandmarkRole { type: string; eligible: boolean; source: string | null }
interface LandmarkInfo {
  territories: string[];
  roles: Record<string, LandmarkRole>;
  sources: { key: string; id?: string; url?: string }[];
  population: number;
}

export function landmarkInfo(row: LandmarkRow): LandmarkInfo { return JSON.parse(row.detail) as LandmarkInfo; }

// Els paquets revisats només assignen una àrea de visita als llocs acreditables.
const visitableAreas = ['exterior', 'urban-footprint', 'approximate-city'];
const visitableAccess = ['public', 'exterior', 'city'];
export function isVisitableLandmark(place: LandmarkRow) {
  return Number.isFinite(place.dwell) && place.dwell > 0 && visitableAccess.includes(place.access) &&
    visitableAreas.includes(place.area_type);
}

interface AreaCandidate extends LandmarkRow { part: number; rings: Uint8Array; west: number; east: number }
export type Approach = 'inside' | 'uncertain' | 'outside';
type NearbyLandmark = { place: LandmarkRow; approach: Approach; meters: number };

async function readLandmarkAreas(db: Pick<SQLiteDatabase, 'getAllAsync'>, point: Coordinate) {
  const longitude = wrapLongitude(point.longitude);
  const x = 0.001 / Math.max(0.065, Math.cos(point.latitude * Math.PI / 180));
  const north = point.latitude + 0.001, south = point.latitude - 0.001;
  const ranges = longitude - x < -180 ? [[longitude - x + 360, 180], [-180, longitude + x]]
    : longitude + x > 180 ? [[longitude - x, 180], [-180, longitude + x - 360]] : [[longitude - x, longitude + x]];
  const result = new Map<number, AreaCandidate>();
  for (const [west, east] of ranges) {
    const rows = await db.getAllAsync<AreaCandidate>(`SELECT DISTINCT p.*, a.part, a.rings, s.west, s.east FROM spatial s
      JOIN visit_areas a ON a.part = s.part JOIN places p ON p.id = a.place
      WHERE s.band BETWEEN ? AND ? AND s.west <= ? AND s.east >= ? AND s.south <= ? AND s.north >= ?`,
    Math.floor(south * 4), Math.floor(north * 4), east, west, north, south);
    for (const row of rows) result.set(row.part, row);
  }
  return [...result.values()];
}

function evidenceNear(fix: Fix, rows: AreaCandidate[]) {
  const places = new Map<string, NearbyLandmark>();
  for (const row of rows) {
    const check = checkBoundary(fix, { ...row, kind: row.category });
    const margin = Math.max(fix.accuracy ?? Infinity, 3);
    const approach = check.boundaryMeters <= margin ? 'uncertain' : check.inside ? 'inside' : 'outside';
    const previous = places.get(row.id);
    if (!previous || previous.approach === 'outside' || (previous.approach === 'uncertain' && approach === 'inside')) {
      places.set(row.id, { place: row, approach, meters: distanceMeters(fix, { latitude: row.lat, longitude: row.lon }) });
    }
  }
  // Es pot visitar la ciutat i un monument alhora. Dos monuments superposats necessiten lectures diferenciades.
  const nearest = [...places.values()].filter(({ place, approach }) => approach === 'inside' && place.category !== 'city')
    .sort((a, b) => a.meters - b.meters || a.place.id.localeCompare(b.place.id))[0];
  if (nearest) for (const entry of places.values()) {
    if (entry !== nearest && entry.place.category !== 'city' && entry.approach === 'inside') entry.approach = 'uncertain';
  }
  return places;
}

export async function landmarkEvidence(fix: Fix, country?: string) {
  const local = country ? await readPublicCatalog(country, (db) => readLandmarkAreas(db, fix), 'landmarks') : null;
  const rows = local ?? await readPublicCatalog('world', (db) => readLandmarkAreas(db, fix), 'landmarks');
  return rows && { nearby: evidenceNear(fix, rows), detailed: local !== null };
}

function queryVisible(db: SQLiteDatabase, bounds: Bounds, cap: number, onlyCapitals: boolean) {
  const west = wrapLongitude(bounds.west), east = wrapLongitude(bounds.east);
  const range = bounds.east - bounds.west >= 360 ? '1=1' : west <= east ? '(lon BETWEEN ? AND ?)' : '(lon >= ? OR lon <= ?)';
  const values = range === '1=1' ? [] : [west, east];
  return db.getAllAsync<LandmarkRow>(`SELECT * FROM places WHERE lat BETWEEN ? AND ? AND ${range}
    ${onlyCapitals ? "AND icon='capital'" : ''} ORDER BY score DESC,id LIMIT ?`, bounds.south, bounds.north, ...values, cap);
}

export async function nearbyLandmarks(point: Coordinate, meters: number, country?: string) {
  const bounds = radiusBounds(point, meters);
  // El límit de la capa cartogràfica és per dibuixar. Aquí filtrem per radi abans de retallar resultats.
  const query = (db: SQLiteDatabase) => queryVisible(db, bounds, -1, false);
  const [global, local] = await Promise.all([readPublicCatalog('world', query, 'landmarks'),
    country ? readPublicCatalog(country, query, 'landmarks') : null]);
  return [...new Map([...(global ?? []), ...(local ?? [])].map((row) => [row.id, row])).values()]
    .map((place) => ({ place, meters: distanceMeters(point, { latitude: place.lat, longitude: place.lon }) }))
    .filter((entry) => entry.meters <= meters)
    .sort((a, b) => a.meters - b.meters || b.place.score - a.place.score || a.place.id.localeCompare(b.place.id));
}

export async function visibleLandmarks(bounds: Bounds, zoom: number, country?: string) {
  const onlyCapitals = zoom < 7;
  const cap = onlyCapitals ? 24 : zoom < 12 ? 42 : 90;
  const global = await readPublicCatalog('world', (db) => queryVisible(db, bounds, cap, onlyCapitals), 'landmarks') ?? [];
  const local = !onlyCapitals && country ? await readPublicCatalog(country, (db) => queryVisible(db, bounds, cap, false), 'landmarks') : null;
  return [...new Map([...global, ...(local ?? [])].map((row) => [row.id, row])).values()]
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, cap);
}

export async function getLandmark(id: string, country?: string) {
  const query = (db: SQLiteDatabase) => db.getFirstAsync<LandmarkRow>('SELECT * FROM places WHERE id=?', id);
  return (country ? await readPublicCatalog(country, query, 'landmarks') : null) ?? readPublicCatalog('world', query, 'landmarks');
}

export function searchLandmarks(term: string, code = 'world') {
  const names = catalogNameQuery(term, ['en', 'es', 'name']);
  return readPublicCatalog(code, (db) => db.getAllAsync<LandmarkRow>(`SELECT * FROM places
    WHERE ${names.where} ORDER BY ${names.rank},score DESC,id LIMIT 24`, ...names.values), 'landmarks');
}

export const placesPageSize = 48;

export async function countryLandmarks(country: string, category: PlaceCategory | undefined, territory: string | undefined, term: string,
  offset: number, status: PlaceStatus, visited: string[]) {
  const names = term && catalogNameQuery(term, ['en', 'es', 'name']);
  const selected = category ? ' AND category=?' : '';
  const linked = territory ? " AND (EXISTS (SELECT 1 FROM json_each(detail,'$.territories') WHERE value=?) OR EXISTS (SELECT 1 FROM targets WHERE territory=? AND place=p.id))" : '';
  // El filtre entra abans de paginar. Si el paquet local falta, la mateixa consulta llegeix la selecció mundial.
  const recorded = 'p.id IN (SELECT value FROM json_each(?))';
  const eligible = `dwell>0 AND access IN (${visitableAccess.map(() => '?').join(',')}) AND area_type IN (${visitableAreas.map(() => '?').join(',')})`;
  const state = status === 'all' ? '' : status === 'visited' ? `AND ${recorded}`
    : `AND NOT (${recorded}) AND ${status === 'info' ? 'NOT ' : ''}(${eligible})`;
  const condition = status === 'all' ? [] : [JSON.stringify(visited), ...(status === 'visited' ? [] : [...visitableAccess, ...visitableAreas])];
  const query = (db: SQLiteDatabase) => db.getAllAsync<LandmarkRow>(`SELECT p.* FROM places p WHERE country=?${selected}${linked}
    ${state} ${names ? `AND ${names.where}` : ''} ORDER BY ${names ? `${names.rank},` : ''} score DESC,id LIMIT ? OFFSET ?`,
  country, ...(category ? [category] : []), ...(territory ? [territory, territory] : []), ...condition, ...(names ? names.values : []),
  placesPageSize + 1, offset);
  return await readPublicCatalog(country, query, 'landmarks') ?? await readPublicCatalog('world', query, 'landmarks') ?? [];
}

export function nationalCapitals() {
  return readPublicCatalog('world', (db) => db.getAllAsync<LandmarkRow>(`SELECT p.* FROM places p
    WHERE p.icon='capital' AND EXISTS(SELECT 1 FROM json_each(p.detail,'$.roles') role
      WHERE role.key='country:'||p.country AND json_extract(role.value,'$.type')='national')
    ORDER BY p.country,p.en,p.id`), 'landmarks');
}

export function visitableCastles(code: string) {
  return readPublicCatalog(code, (db) => db.getAllAsync<LandmarkRow>(`SELECT * FROM places
    WHERE country=? AND icon='castle' AND dwell>0 AND access IN ('public','exterior') ORDER BY score DESC,id`, code), 'landmarks');
}

export async function collectionLandmarks(country: string, territory: string) {
  const query = (db: SQLiteDatabase) => db.getAllAsync<LandmarkRow>(`SELECT p.* FROM places p
    WHERE p.country=? AND p.category<>'city' AND p.dwell>0 AND EXISTS(
      SELECT 1 FROM json_each(p.detail,'$.territories') WHERE value=?
    ) ORDER BY p.score DESC,p.id`, country, territory);
  const local = await readPublicCatalog(country, query, 'landmarks');
  const rows = local ?? await readPublicCatalog('world', query, 'landmarks') ?? [];
  return { places: rows.filter(isVisitableLandmark), detailed: local !== null };
}

export async function landmarkObjectives(place: LandmarkRow) {
  const query = (db: SQLiteDatabase) => db.getAllAsync<{ territory: string }>(`SELECT territory FROM targets
    WHERE place=? AND eligible=1 ORDER BY CASE WHEN territory LIKE 'country:%' THEN 1 ELSE 0 END,territory LIMIT 12`, place.id);
  return await readPublicCatalog(place.country, query, 'landmarks') ?? await readPublicCatalog('world', query, 'landmarks') ?? [];
}

export async function territoryLandmarks(code: string, territory: string) {
  const query = async (db: SQLiteDatabase) => {
    const rule = await db.getFirstAsync<{ minimum: number; subdivisions: number; available: number }>(
      'SELECT minimum,subdivisions,available FROM territory_rules WHERE territory=?', territory);
    const places = await db.getAllAsync<LandmarkRow & { eligible: number; subdivision: string | null }>(`SELECT p.*,t.eligible,t.subdivision FROM targets t JOIN places p ON p.id=t.place
      WHERE t.territory=? ORDER BY t.ordinal`, territory);
    const references = await db.getAllAsync<LandmarkRow>(`SELECT p.* FROM places p WHERE p.country=? AND p.category='city' AND
      EXISTS (SELECT 1 FROM json_each(p.detail,'$.roles') r WHERE r.key=?) ORDER BY p.score DESC,p.id LIMIT 4`, code, territory);
    return { rule, places, references };
  };
  return await readPublicCatalog(code, query, 'landmarks') ?? await readPublicCatalog('world', query, 'landmarks');
}
