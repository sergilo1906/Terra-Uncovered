// La banda de latitud filtra les caixes abans de passar els anells a JavaScript.
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Coordinate } from '../types/exploration';
import { longitudeMeters, type BoundaryPart } from './contains';
import type { TerritoryRow } from './model';

type Candidate = BoundaryPart & TerritoryRow;

const partQuery = `SELECT DISTINCT p.id AS part, e.*, s.west, s.east, p.rings
  FROM spatial s JOIN polygons p ON p.id = s.part JOIN entities e ON e.id = p.entity_id
  WHERE s.band BETWEEN ? AND ? AND s.south <= ? AND s.north >= ? AND s.west <= ? AND s.east >= ?`;

export async function readNearbyPolygons(db: Pick<SQLiteDatabase, 'getAllAsync'>, point: Coordinate, horizon: number) {
  const latitudeMargin = horizon / 110_500;
  const south = Math.max(-90, point.latitude - latitudeMargin);
  const north = Math.min(90, point.latitude + latitudeMargin);
  const longitudeMargin = Math.min(180, horizon / longitudeMeters(Math.max(Math.abs(south), Math.abs(north))));
  const left = point.longitude - longitudeMargin, right = point.longitude + longitudeMargin;
  // Els polígons exportats no donen la volta al món. Si el marge creua 180°, consultem els dos costats.
  const ranges = left < -180 ? [[left + 360, 180], [-180, right]]
    : right > 180 ? [[left, 180], [-180, right - 360]] : [[left, right]];
  const found = new Map<number, Candidate>();
  for (const [west, east] of ranges) {
    const rows = await db.getAllAsync<Candidate>(partQuery, Math.floor(south / 2), Math.floor(north / 2), north, south, east, west);
    for (const row of rows) found.set(row.part, row);
  }
  return [...found.values()];
}
