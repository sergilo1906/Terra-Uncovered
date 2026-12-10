// Reutilitza els punts de ruta i desa observacions de territori després del registre GPS.
import { geographyManifest } from '../geography/catalog';
import { invalidateGeographicLookup, locateTerritories } from '../geography/locate';
import type { GeographicMatch } from '../geography/model';
import type { ExplorationScope, Fix } from '../types/exploration';
import { createCatalogQueue } from './catalogQueue';
import { database, write } from './database';

type PendingFix = Fix & { tripId: number };
const batchSize = 12;

async function resolveBatch(country?: string, scope: ExplorationScope = 'real') {
  const db = await database(scope);
  const samples = await db.getAllAsync<PendingFix>(`SELECT COALESCE(r.latitude,g.latitude) AS latitude,
    COALESCE(r.longitude,g.longitude) AS longitude, COALESCE(r.accuracy,g.accuracy) AS accuracy, g.timestamp,
    g.trip_id AS tripId FROM geography_pending g LEFT JOIN route_points r ON r.trip_id = g.trip_id AND r.timestamp = g.timestamp
    WHERE g.country ${country ? '= ?' : 'IS NULL'} ORDER BY g.timestamp, g.trip_id LIMIT ?`,
  ...(country ? [country, batchSize] : [batchSize]));
  if (!samples.length) return false;
  const resolved: { point: PendingFix; result: GeographicMatch }[] = [];
  for (const point of samples) {
    const result = await locateTerritories(point);
    if (result.status === 'unavailable' || (country && result.status === 'missing-detail')) break;
    resolved.push({ point, result });
  }
  if (!resolved.length) return false;

  await write(async (destination) => {
    for (const { point, result } of resolved) {
      // Si l'usuari ha esborrat la ruta o les dades durant la consulta, no en recuperem cap rastre.
      const stillExists = await destination.getFirstAsync('SELECT 1 FROM geography_pending WHERE trip_id = ? AND timestamp = ?',
        point.tripId, point.timestamp);
      if (!stillExists) continue;
      const entries = result.ambiguousKinds.includes('country') ? []
        : result.country ? [result.country, ...result.territories] : result.territories;
      for (const { id } of entries) {
        await destination.runAsync(`INSERT INTO geography_visits VALUES (?, ?, ?, ?)
          ON CONFLICT(territory_id) DO UPDATE SET first_seen_at = MIN(first_seen_at, excluded.first_seen_at),
          last_seen_at = MAX(last_seen_at, excluded.last_seen_at), catalog_version = MAX(catalog_version, excluded.catalog_version)`,
        id, point.timestamp, point.timestamp, geographyManifest.version);
      }
      if (result.status === 'missing-detail' && result.country) {
        await destination.runAsync('UPDATE geography_pending SET country = ? WHERE trip_id = ? AND timestamp = ?',
          result.country.country, point.tripId, point.timestamp);
      } else {
        await destination.runAsync('DELETE FROM geography_pending WHERE trip_id = ? AND timestamp = ?', point.tripId, point.timestamp);
      }
    }
  }, scope);
  return resolved.length === batchSize;
}

export const resolveNewTerritories = createCatalogQueue(resolveBatch);
export const resolveSimulatedTerritories = createCatalogQueue((country) => resolveBatch(country, 'simulation'));

export function replayCountry(code: string, drain = true) {
  invalidateGeographicLookup();
  return resolveNewTerritories({ country: code, drain });
}

export async function pendingCatalogs() {
  return (await database()).getAllAsync<{ country: string; points: number }>(`SELECT country, COUNT(*) AS points FROM geography_pending
    WHERE country IS NOT NULL GROUP BY country ORDER BY points DESC, country`);
}
