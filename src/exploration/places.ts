// Identifica països i ciutats a partir de polígons locals i una quadrícula de cerca.
import type { Coordinate, VisitedPlace } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

type Polygon = [west: number, south: number, east: number, north: number, rings: number[][]];
type Country = [id: string, nameEn: string, nameEs: string, polygons: Polygon[]];
type City = [...Country, longitude: number, latitude: number];
type Region = [id: string, nameEn: string, nameEs: string, country: string, area: number, polygons: Polygon[]];
type Boundary = { polygons: Polygon[]; area?: number; centre?: Coordinate };
type IndexedPlace = { place: VisitedPlace; polygon: Polygon; centre?: Coordinate; country?: string };

let grid: Map<number, IndexedPlace[]> | undefined;
const regionGrids = new Map<string, Map<number, IndexedPlace[]>>();
const regionIndex = () => require('../../assets/atlas-regions/index.json') as {
  countries: Record<string, number>;
  regions: Record<string, number>;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Els paquets es carreguen quan arriba una visita al país.
const regionPack = (index: number) => (require('../../assets/atlas-regions/load.js') as (() => Region[])[])[index]();
const boundaries = new Map<string, Boundary>();
const size = 5;
const column = (longitude: number) => Math.floor((longitude + 180) / size);
const row = (latitude: number) => Math.floor((latitude + 90) / size);

function buildGrid(countryId?: string) {
  const result = new Map<number, IndexedPlace[]>();
  function add(place: VisitedPlace, polygons: Polygon[], centre?: Coordinate, country?: string, area?: number) {
    if (!country) boundaries.set(`${place.kind}:${place.id}`, { polygons, centre, area });
    for (const polygon of polygons) {
      const [west, south, east, north] = polygon;
      const item = { place, polygon, centre, country };
      for (let y = row(south); y <= row(north); y++) {
        for (let x = column(west); x <= column(east); x++) {
          const key = y * 100 + x;
          const list = result.get(key);
          if (list) list.push(item);
          else result.set(key, [item]);
        }
      }
    }
  }
  if (countryId) {
    const pack = regionIndex().countries[countryId];
    const data = pack === undefined ? [] : regionPack(pack);
    for (const [id, nameEn, nameEs, country, area, polygons] of data) {
      if (country === countryId) add({ kind: 'region', id, nameEn, nameEs }, polygons, undefined, country, area);
    }
    return result;
  }
  const data = require('../../assets/atlas-places.json') as { countries: Country[]; cities: City[] };
  for (const [id, nameEn, nameEs, polygons] of data.countries) add({ kind: 'country', id, nameEn, nameEs }, polygons);
  for (const [id, nameEn, nameEs, polygons, longitude, latitude] of data.cities) {
    add({ kind: 'city', id, nameEn, nameEs }, polygons, { longitude, latitude });
  }
  return result;
}

function insideRing(x: number, y: number, ring: number[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1];
    const yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < ring[i] + (y - yi) * (ring[j] - ring[i]) / (yj - yi)) inside = !inside;
  }
  return inside;
}

function insidePolygon(point: Coordinate, [west, south, east, north, rings]: Polygon) {
  const { longitude: x, latitude: y } = point;
  return x >= west && x <= east && y >= south && y <= north &&
    insideRing(x, y, rings[0]) && !rings.slice(1).some((hole) => insideRing(x, y, hole));
}

function matches(point: Coordinate, index: Map<number, IndexedPlace[]>, country?: string) {
  const candidates = index.get(row(point.latitude) * 100 + column(point.longitude)) ?? [];
  const places = new Map<string, VisitedPlace>();
  for (const { place, polygon, centre, country: owner } of candidates) {
    if (owner !== country || (centre && distanceMeters(centre, point) > 5_000)) continue;
    if (insidePolygon(point, polygon)) places.set(place.id, place);
  }
  return [...places.values()];
}

// Només accepta llocs inequívocs i només cerca regions dins del país confirmat.
export function placesAt(point: Coordinate, regions = false) {
  grid ??= buildGrid();
  const found = matches(point, grid);
  const countries = found.filter(({ kind }) => kind === 'country');
  if (countries.length !== 1) return [];
  const cities = found.filter(({ kind }) => kind === 'city');
  const locations = [...countries, ...(cities.length === 1 ? cities : [])];
  if (regions) {
    const country = countries[0].id;
    let localGrid = regionGrids.get(country);
    if (!localGrid) {
      if (regionGrids.size === 4) regionGrids.delete(regionGrids.keys().next().value!);
      localGrid = buildGrid(country);
      regionGrids.set(country, localGrid);
    }
    const local = matches(point, localGrid, country);
    if (local.length === 1) locations.push(local[0]);
  }
  return locations;
}

export function boundaryFor(place: Pick<VisitedPlace, 'kind' | 'id'>) {
  if (place.kind === 'region') {
    const pack = regionIndex().regions[place.id];
    const value = pack === undefined ? undefined : regionPack(pack).find(([id]) => id === place.id);
    return value ? { polygons: value[5], area: value[4], centre: undefined } : undefined;
  }
  grid ??= buildGrid();
  return boundaries.get(`${place.kind}:${place.id}`);
}
