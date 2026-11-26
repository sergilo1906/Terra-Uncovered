// Llegeix només les cel·les que poden obrir la boira d'una tessel·la del mapa.
import type { SQLiteDatabase } from 'expo-sqlite';
import { wrapLongitude } from '../utils/geo';
import { padForCellOverlap, type SpatialTile, tilesInBounds } from '../utils/spatialTiles';

export async function readCellsForTile(
  db: Pick<SQLiteDatabase, 'getAllAsync'>, tile: SpatialTile, overview = false, cellLimit = 4_000,
) {
  // L'índex de prefixos de SQLite troba ràpidament la tessel·la i les vores veïnes.
  const padded = padForCellOverlap(tile.bounds);
  const keys = tilesInBounds(padded, tile.z).map(({ key }) => key);
  const regions = keys.map(() => '(tile_key >= ? AND tile_key < ?)').join(' OR ');
  const west = wrapLongitude(padded.west);
  const east = wrapLongitude(padded.east);
  const longitude = west <= east ? 'longitude BETWEEN ? AND ?' : '(longitude >= ? OR longitude <= ?)';
  const select = `FROM cells WHERE (${regions}) AND latitude BETWEEN ? AND ? AND ${longitude}`;
  const args = [...keys.flatMap((key) => [key, key + '4']), padded.south, padded.north, west, east];
  const rows = overview
    ? await db.getAllAsync<{ id: string }>(`SELECT MIN(id) AS id ${select}
        GROUP BY substr(tile_key, 1, ?) LIMIT ?`, ...args, Math.min(tile.z + 5, 16), cellLimit)
    : await db.getAllAsync<{ id: string }>(`SELECT id ${select} LIMIT ?`, ...args, cellLimit + 1);

  return { ids: rows.map(({ id }) => id), overflow: !overview && rows.length > cellLimit };
}
