// Llegeix només les cel·les que poden obrir la boira d'una tessel·la del mapa.
import type { SQLiteDatabase } from 'expo-sqlite';
import { EXPLORATION_RADIUS_METERS, FAST_GROUND_METERS, MAX_INTERPOLATED_METERS } from '../exploration/config';
import type { SavedStroke, TerritoryStroke } from '../exploration/territory';
import type { Bounds, Coordinate } from '../types/exploration';
import { EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';
import { padForCellOverlap, type SpatialTile, tilesInBounds } from '../utils/spatialTiles';

function queryRegion(tile: SpatialTile, padded: Bounds) {
  const keys = tilesInBounds(padded, tile.z).map(({ key }) => key);
  const west = wrapLongitude(padded.west);
  const east = wrapLongitude(padded.east);
  const longitude = west <= east ? 'longitude BETWEEN ? AND ?' : '(longitude >= ? OR longitude <= ?)';
  return { keys, where: `latitude BETWEEN ? AND ? AND ${longitude}`, args: [padded.south, padded.north, west, east] };
}

export async function readCellsForTile(
  db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, cellLimit = 4_000, before?: number,
) {
  // Només les cel·les històriques dibuixen territori. Les noves serveixen per a les estadístiques.
  const { keys, where, args } = queryRegion(tile, padForCellOverlap(tile.bounds));
  const regions = keys.map(() => '(tile_key >= ? AND tile_key < ?)').join(' OR ');
  const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM cells WHERE substr(id, 2, 1) = 'b' AND (${regions})
    AND ${where}${before === undefined ? '' : ' AND first_discovered_at < ?'} LIMIT ?`,
  ...keys.flatMap((key) => [key, key + '4']), ...args, ...(before === undefined ? [] : [before]), cellLimit + 1);

  return { ids: rows.map(({ id }) => id), overflow: rows.length > cellLimit };
}

export function fogQueryPadding(bounds: Bounds) {
  // El centre indexat és el final. El marge inclou el radi i el tram interpolat anterior.
  const maxStroke = Math.max(MAX_INTERPOLATED_METERS, FAST_GROUND_METERS);
  const margin = (Math.max(80, EXPLORATION_RADIUS_METERS) + maxStroke + 4) / EARTH_RADIUS_METERS * 180 / Math.PI;
  return padForCellOverlap(bounds, margin);
}

export function strokeTouchesTile(bounds: Bounds, stroke: TerritoryStroke) {
  const margin = (stroke.radius + 4) * 180 / (Math.PI * EARTH_RADIUS_METERS);
  const box = padForCellOverlap(bounds, margin);
  const start = stroke.from ?? stroke.to;
  if (Math.max(start.latitude, stroke.to.latitude) < box.south || Math.min(start.latitude, stroke.to.latitude) > box.north) return false;
  const end = start.longitude + wrapLongitude(stroke.to.longitude - start.longitude);
  return [-360, 0, 360].some((shift) => Math.max(start.longitude, end) + shift >= box.west &&
    Math.min(start.longitude, end) + shift <= box.east);
}

// Un representant real per clau, amb una cerca acotada a l'índex. No llegim tots els punts del país.
export async function readOverviewPoints(db: Pick<SQLiteDatabase, 'getAllAsync'>, keys: string[], before?: number, since?: number) {
  return db.getAllAsync<Coordinate>(`SELECT c.latitude,c.longitude FROM json_each(?) AS tile JOIN cells c ON c.rowid=(
    SELECT rowid FROM cells INDEXED BY cells_overview_tile WHERE tile_key>=tile.value AND tile_key<tile.value||'4'
    ${before === undefined ? '' : ' AND first_discovered_at<?'}
    ${since === undefined ? '' : ' AND first_discovered_at>=?'} ORDER BY tile_key LIMIT 1)`, JSON.stringify(keys),
  ...(before === undefined ? [] : [before]), ...(since === undefined ? [] : [since]));
}

// El mapa regional mostra una mostra de trams confirmats. Mai uneix punts de tessel·les veïnes.
export async function readOverviewSegments(db: Pick<SQLiteDatabase, 'getAllAsync'>, keys: string[], before?: number) {
  const rows = await db.getAllAsync<{ segments: string }>(`SELECT (
    SELECT json_group_array(json_array(x,y,longitude,latitude)) FROM (
      SELECT origin_lng AS x,origin_lat AS y,longitude,latitude FROM territory_strokes
      WHERE fog_key>=tile.value AND fog_key<tile.value||'4' AND origin_lat IS NOT NULL
      ${before === undefined ? '' : ' AND timestamp<?'}
      ORDER BY fog_key,timestamp,trip_id LIMIT 6)
    ) AS segments FROM json_each(?) AS tile`,
  ...(before === undefined ? [] : [before]), JSON.stringify(keys));
  return rows.flatMap(({ segments }) => JSON.parse(segments) as [number, number, number, number][]);
}

type StrokeCursor = { fogKey: string; timestamp: number; tripId: number };

async function readStrokePage(db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, before?: number,
  cursor?: StrokeCursor, limit = 192) {
  const { keys, where, args } = queryRegion(tile, fogQueryPadding(tile.bounds));
  // Llegim els prefixos primer. Amb els prefixos units per OR SQLite podia recórrer tot l'índex
  // per satisfer l'ordre de la pàgina, fins i tot quan la vista contenia molt poques petjades.
  const rows = await db.getAllAsync<StrokeCursor & { latitude: number; longitude: number;
    fromLat: number | null; fromLng: number; radius: number }>(`SELECT trip_id AS tripId, timestamp, latitude, longitude,
    origin_lat AS fromLat, origin_lng AS fromLng, discovery_radius AS radius, fog_key AS fogKey
    FROM json_each(?) AS tile CROSS JOIN territory_strokes INDEXED BY territory_strokes_fog_key
    WHERE fog_key>=${cursor ? 'MAX(tile.value, ?)' : 'tile.value'} AND fog_key<tile.value||'4'
    AND ${where}${before === undefined ? '' : ' AND timestamp < ?'}
    ${cursor ? 'AND (fog_key, timestamp, trip_id) > (?, ?, ?)' : ''}
    ORDER BY fog_key, timestamp, trip_id LIMIT ?`, JSON.stringify(keys), ...(cursor ? [cursor.fogKey] : []),
  ...args, ...(before === undefined ? [] : [before]),
  ...(cursor ? [cursor.fogKey, cursor.timestamp, cursor.tripId] : []), limit);
  const candidates: SavedStroke[] = rows.map(({ tripId, timestamp, latitude, longitude, fromLat, fromLng, radius }) => ({
    tripId, timestamp, radius, to: { latitude, longitude },
    from: fromLat === null ? null : { latitude: fromLat, longitude: fromLng },
  }));
  const next = rows.length === limit ? rows[rows.length - 1] : undefined;
  // El marge SQL localitza trams llargs. Els punts llunyans no entren al càlcul de polígons.
  return { strokes: candidates.filter((stroke) => strokeTouchesTile(tile.bounds, stroke)), next };
}

// L'índex dona un cursor estable encara que dues expedicions tinguin la mateixa hora.
export async function* readStrokePages(db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, before?: number) {
  let cursor: StrokeCursor | undefined;
  do {
    const page = await readStrokePage(db, tile, before, cursor);
    if (page.strokes.length) yield page.strokes;
    cursor = page.next;
  } while (cursor);
}
