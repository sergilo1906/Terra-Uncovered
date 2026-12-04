// Llegeix els contorns publicats i obre la boira sense alterar cap petjada física.
import type { FeatureCollection, MultiPolygon as GeoMultiPolygon, Polygon as GeoPolygon } from 'geojson';
import { difference, intersection, type MultiPolygon, type Polygon } from 'polygon-clipping';
import { sumDiscoveredArea } from '../database/passport';
import { catalogPreview, geographyManifest, readPublicCatalog } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import { currentCatalogId } from '../geography/model';
import type { Bounds, Coordinate, ExplorationScope } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';
import { atlasContours, contourBounds, overlaps } from './atlasContours';
import { collection, featuresFor, type FogGeometry } from './fog';
import { rectangle } from './territoryGeometry';

function boxes(bounds: Bounds) {
  const south = Math.max(-MERCATOR_LIMIT, bounds.south), north = Math.min(MERCATOR_LIMIT, bounds.north);
  const width = bounds.east - bounds.west;
  const west = wrapLongitude(bounds.west);
  if (width >= 360) return [{ south, north, west: -180, east: 180 }];
  const east = west + width;
  return east > 180 ? [{ south, north, west, east: 180 }, { south, north, west: -180, east: east - 360 }]
    : [{ south, north, west, east }];
}

function decode(rings: Uint8Array): Polygon {
  const data = new DataView(rings.buffer, rings.byteOffset, rings.byteLength);
  let offset = 4;
  return Array.from({ length: data.getUint32(0, true) }, () => {
    const size = data.getUint32(offset, true);
    offset += 4;
    return Array.from({ length: size }, () => {
      const vertex: [number, number] = [data.getInt32(offset, true) / 1e6, data.getInt32(offset + 4, true) / 1e6];
      offset += 8;
      return vertex;
    });
  });
}

const spatial = 's.band BETWEEN ? AND ? AND s.south<=? AND s.north>=? AND s.west<=? AND s.east>=?';
const spatialArgs = ({ north, south, west, east }: Bounds) => [Math.floor(south / 2), Math.floor(north / 2), north, south, east, west];
type Contour = { id: string; geometry: string };

function decodePreview(geometry: string): MultiPolygon {
  const shape = JSON.parse(geometry) as GeoPolygon | GeoMultiPolygon;
  return (shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates) as MultiPolygon;
}

function readPreviews(code: string, ids: string[]) {
  return ids.length ? readPublicCatalog(code, (db) => db.getAllAsync<Contour>(
    'SELECT id,geometry FROM preview WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids))) : Promise.resolve([]);
}

async function readPrecise(code: string, ids: string[], view: Bounds[], perTerritory = 950_000, budget = 1_400_000) {
  if (!ids.length) return;
  return readPublicCatalog(code, async (db) => {
    const geometries = new Map<string, MultiPolygon>();
    const sizes = new Map<string, number>();
    const seen = new Set<number>();
    for (const box of view) {
      const query = `FROM spatial s JOIN polygons p ON p.id=s.part WHERE ${spatial}
        AND p.entity_id IN (SELECT value FROM json_each(?))`;
      const args = [...spatialArgs(box), JSON.stringify(ids)];
      const rows = await db.getAllAsync<{ id: number; key: string; bytes: number }>(
        `SELECT DISTINCT p.id,p.entity_id AS key,length(p.rings) AS bytes ${query}`, ...args);
      for (const { id, key, bytes } of rows) {
        if (seen.has(id)) continue;
        seen.add(id);
        sizes.set(key, (sizes.get(key) ?? 0) + bytes);
      }
    }
    // Si una costa és massa gran per a la vista, fem servir el contorn simplificat publicat.
    let remainingBytes = budget;
    const selected: string[] = [];
    for (const [id, size] of sizes) {
      if (size > Math.min(perTerritory, remainingBytes)) continue;
      remainingBytes -= size;
      selected.push(id);
    }
    if (!selected.length) return geometries;
    seen.clear();
    for (const box of view) {
      const rows = await db.getAllAsync<{ id: number; key: string; rings: Uint8Array }>(
        `SELECT DISTINCT p.id,p.entity_id AS key,p.rings FROM spatial s JOIN polygons p ON p.id=s.part
          WHERE ${spatial} AND p.entity_id IN (SELECT value FROM json_each(?))`, ...spatialArgs(box), JSON.stringify(selected));
      for (const { id, key, rings } of rows) {
        if (seen.has(id)) continue;
        seen.add(id);
        const shapes = geometries.get(key) ?? [];
        shapes.push(decode(rings));
        geometries.set(key, shapes);
      }
    }
    return geometries;
  });
}

export async function loadRewardGeometry(ids: string[], bounds: Bounds, zoom = 9): Promise<MultiPolygon> {
  if (!ids.length) return [];
  const view = boxes(bounds);
  const current = new Set(ids.map((id) => currentCatalogId(id, geographyManifest.equivalences)));
  const countries = [...new Set([...current].map((id) => id.split(':')[1]).filter(Boolean))];
  const visible = await readPublicCatalog('world', async (db) => {
    const codes = new Set<string>();
    for (const box of view) {
      const rows = await db.getAllAsync<{ code: string }>(`SELECT DISTINCT substr(p.entity_id,9) AS code FROM spatial s
        JOIN polygons p ON p.id=s.part WHERE ${spatial} AND substr(p.entity_id,1,8)='country:'
        AND substr(p.entity_id,9) IN (SELECT value FROM json_each(?))`, ...spatialArgs(box), JSON.stringify(countries));
      for (const row of rows) codes.add(row.code);
    }
    return codes;
  });
  if (!visible?.size) return [];
  const worldIds: string[] = [];
  const local = new Map<string, string[]>();
  for (const id of current) {
    const [kind, code] = id.split(':');
    if (!visible.has(code) || (kind !== 'country' && current.has(`country:${code}`))) continue;
    if (kind === 'country' || kind === 'zone') worldIds.push(id);
    if (kind !== 'country') local.set(code, [...local.get(code) ?? [], id]);
  }
  const contours = new Map<string, MultiPolygon>();
  const national = worldIds.filter((id) => id.startsWith('country:'));
  if ((zoom >= 5 && national.length <= 8) || zoom >= 11) {
    const precise = await readPrecise('world', national, view, 2_150_000, 2_400_000);
    for (const [id, shapes] of precise ?? []) contours.set(id, shapes);
  }
  for (const { id, geometry } of await readPreviews('world', worldIds.filter((id) => !contours.has(id))) ?? []) {
    contours.set(id, decodePreview(geometry));
  }
  for (const [code, keys] of local) {
    if (zoom >= 6) for (const [id, shapes] of await readPrecise(code, keys, view) ?? []) contours.set(id, shapes);
    for (const { id, geometry } of await readPreviews(code, keys.filter((id) => !contours.has(id))) ?? []) {
      contours.set(id, decodePreview(geometry));
    }
    if (zoom < 6) for (const [id, shapes] of await readPrecise(code, keys.filter((id) => !contours.has(id)), view) ?? []) {
      contours.set(id, shapes);
    }
  }
  // Tal·lem les geometries a la vista ampliada abans de combinar-les amb la boira.
  const windows = view.map((bounds) => ({ bounds, clip: rectangle(bounds) }));
  // No cal dissoldre totes les fronteres en un polígon mundial. Cada franja fusiona només els contorns que toca.
  return [...contours.values()].flatMap((shape) => atlasContours(shape, zoom).flatMap((polygon) => {
    const box = contourBounds(polygon[0]);
    return windows.flatMap(({ bounds, clip }) => {
      if (!overlaps(box, bounds)) return [];
      if (box.west >= bounds.west && box.east <= bounds.east && box.south >= bounds.south && box.north <= bounds.north) return [polygon];
      return intersection(polygon, clip);
    });
  }));
}

export function revealTerritories(base: FogGeometry, area: MultiPolygon) {
  if (!area.length) return { fog: base, tint: undefined };
  const visible = [], hidden = [];
  const candidates = area.map((polygon) => ({ polygon, bounds: contourBounds(polygon[0]) }));
  for (const { geometry } of base.features) {
    const polygon = geometry.coordinates as Polygon;
    const box = contourBounds(polygon[0]);
    const cuts = candidates.filter(({ bounds }) => overlaps(box, bounds)).map(({ polygon }) => polygon);
    hidden.push(...featuresFor(cuts.length ? difference(polygon, cuts) : [polygon]));
    if (cuts.length) visible.push(...featuresFor(intersection(polygon, cuts)));
  }
  return { fog: collection(hidden), tint: collection(visible) };
}

// Les fronteres de consulta provenen del catàleg públic. Tocar-les mai registra una visita.
export async function atlasTerritoryAt(point: Coordinate, zoom: number, accuracy = 0) {
  const { country, territories } = await locateTerritories({ ...point, timestamp: Date.now(), accuracy });
  if (zoom < 5.5) return country?.id;
  const kinds = zoom < 8 ? ['zone', 'region'] : ['region', 'county', 'province', 'group', 'zone'];
  if (zoom >= 12) kinds.unshift('city', 'municipality', 'comarca');
  return kinds.map((kind) => territories.find((entry) => entry.kind === kind)?.id).find(Boolean) ?? country?.id;
}

type FrontierProperties = { id: string; kind: string; rewarded: boolean; name: string };

export async function atlasFrontiers(center: Coordinate, zoom: number, codes: ReadonlySet<string>, lang: 'es' | 'en'):
  Promise<FeatureCollection<GeoPolygon | GeoMultiPolygon, FrontierProperties> | undefined> {
  if (zoom >= 13) return;
  if (zoom < 5) {
    const rows = await readPublicCatalog('world', (db) => db.getAllAsync<Contour & { name: string }>(
      `SELECT p.id,p.geometry,e.${lang} AS name FROM preview p JOIN entities e ON e.id=p.id WHERE e.kind='country'`));
    return { type: 'FeatureCollection', features: (rows ?? []).map(({ id, geometry, name }) => ({
      type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: atlasContours(decodePreview(geometry), 3) },
      properties: { id, kind: 'country', name, rewarded: codes.has(id) },
    })) };
  }
  const { country } = await locateTerritories({ ...center, timestamp: Date.now(), accuracy: 0 });
  if (!country) return;
  const preview = await catalogPreview(country.country) ?? await catalogPreview('world', country.country);
  const kinds = zoom < 7.5 ? ['zone', 'country'] : zoom < 10 ? ['county', 'province', 'region', 'group'] : ['comarca', 'city', 'county', 'province'];
  return { type: 'FeatureCollection', features: (preview?.features.features ?? []).flatMap(({ geometry, properties }) =>
    geometry.type !== 'Point' && kinds.includes(properties.kind) ? [{ type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: atlasContours(
        (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) as MultiPolygon, zoom) },
      properties: { id: properties.id, kind: properties.kind, name: properties[lang],
        rewarded: codes.has(properties.id) || codes.has(country.id) } }] : []) };
}

// La suma usa la superfície de cada cel·la. L'assignació prop d'una frontera és aproximada.
export async function territoryOutline(id: string) {
  const [kind, country] = id.split(':');
  const code = kind === 'country' || kind === 'zone' ? 'world' : country;
  const [preview] = await readPreviews(code, [id]) ?? [];
  return preview ? decodePreview(preview.geometry) : (await readPrecise(code, [id], boxes({
    west: -180, east: 180, south: -90, north: 90,
  })))?.get(id);
}

export async function atlasCoverage(id: string, scope: ExplorationScope, current: () => boolean) {
  const source = await territoryOutline(id);
  if (!source?.length || !current()) return;
  return sumDiscoveredArea(scope, { polygons: source.map((polygon) => {
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const [x, y] of polygon[0]) {
      west = Math.min(west, x); south = Math.min(south, y);
      east = Math.max(east, x); north = Math.max(north, y);
    }
    return [west, south, east, north, polygon.map((ring) => ring.flat())];
  }) }, current);
}

export async function atlasTerritoryBounds(id: string, longitude: number): Promise<[number, number, number, number] | undefined> {
  const shape = await territoryOutline(id);
  return outlineBounds(shape, longitude);
}

export function outlineBounds(shape: MultiPolygon | undefined, longitude: number): [number, number, number, number] | undefined {
  if (!shape?.length) return;
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [outer] of shape) for (const [x, y] of outer) {
    const dx = longitude + wrapLongitude(x - longitude);
    west = Math.min(west, dx); east = Math.max(east, dx);
    const latitude = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, y));
    south = Math.min(south, latitude); north = Math.max(north, latitude);
  }
  if (west < east && south < north) return [west, south, east, north];
}
