// Llegeix només les cel·les que poden obrir la boira d'una tessel·la del mapa.
import type { SQLiteDatabase } from 'expo-sqlite';
import { EXPLORATION_RADIUS_METERS, FAST_GROUND_METERS, MAX_INTERPOLATED_METERS } from '../exploration/config';
import type { SavedStroke } from '../exploration/territory';
import type { Bounds } from '../types/exploration';
import { EARTH_RADIUS_METERS, wrapLongitude } from '../utils/geo';
import { padForCellOverlap, type SpatialTile, tilesInBounds } from '../utils/spatialTiles';

function queryRegion(tile: SpatialTile, padded: Bounds, column: 'tile_key' | 'fog_key') {
  const keys = tilesInBounds(padded, tile.z).map(({ key }) => key);
  const regions = keys.map(() => `(${column} >= ? AND ${column} < ?)`).join(' OR ');
  const west = wrapLongitude(padded.west);
  const east = wrapLongitude(padded.east);
  const longitude = west <= east ? 'longitude BETWEEN ? AND ?' : '(longitude >= ? OR longitude <= ?)';
  const args = [...keys.flatMap((key) => [key, key + '4']), padded.south, padded.north, west, east];
  return { where: `(${regions}) AND latitude BETWEEN ? AND ? AND ${longitude}`, args };
}

export async function readCellsForTile(
  db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, cellLimit = 4_000, before?: number,
) {
  // Només les cel·les històriques dibuixen territori. Les noves serveixen per a les estadístiques.
  const { where, args } = queryRegion(tile, padForCellOverlap(tile.bounds), 'tile_key');
  const select = `FROM cells WHERE substr(id, 2, 1) = 'b' AND ${where}${before === undefined ? '' : ' AND first_discovered_at < ?'}`;
  if (before !== undefined) args.push(before);
  const rows = await db.getAllAsync<{ id: string }>(`SELECT id ${select} LIMIT ?`, ...args, cellLimit + 1);

  return { ids: rows.map(({ id }) => id), overflow: rows.length > cellLimit };
}

export function fogQueryPadding(bounds: Bounds) {
  // Indexem el final del tram: també cal trobar les petjades de tren de fins a 350 m.
  const maxStroke = Math.max(MAX_INTERPOLATED_METERS, FAST_GROUND_METERS);
  const margin = (Math.max(80, EXPLORATION_RADIUS_METERS) + maxStroke + 4) / EARTH_RADIUS_METERS * 180 / Math.PI;
  return padForCellOverlap(bounds, margin);
}

type StrokeCursor = { fogKey: string; timestamp: number; tripId: number };

async function readStrokePage(db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, before?: number,
  cursor?: StrokeCursor, limit = 192) {
  const { where, args } = queryRegion(tile, fogQueryPadding(tile.bounds), 'fog_key');
  const rows = await db.getAllAsync<StrokeCursor & { latitude: number; longitude: number;
    fromLat: number | null; fromLng: number; radius: number }>(`SELECT trip_id AS tripId, timestamp, latitude, longitude,
    origin_lat AS fromLat, origin_lng AS fromLng, discovery_radius AS radius, fog_key AS fogKey FROM territory_strokes
    WHERE ${where}${before === undefined ? '' : ' AND timestamp < ?'}
    ${cursor ? 'AND (fog_key, timestamp, trip_id) > (?, ?, ?)' : ''}
    ORDER BY fog_key, timestamp, trip_id LIMIT ?`, ...args, ...(before === undefined ? [] : [before]),
  ...(cursor ? [cursor.fogKey, cursor.timestamp, cursor.tripId] : []), limit);
  const strokes: SavedStroke[] = rows.map(({ tripId, timestamp, latitude, longitude, fromLat, fromLng, radius }) => ({
    tripId, timestamp, radius, to: { latitude, longitude },
    from: fromLat === null ? null : { latitude: fromLat, longitude: fromLng },
  }));
  const next = rows.length === limit ? rows[rows.length - 1] : undefined;
  return { strokes, next };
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
