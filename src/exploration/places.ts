// Identifica països i ciutats a partir de polígons locals i una quadrícula de cerca.
import type { Coordinate, VisitedPlace } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

type Polygon = [west: number, south: number, east: number, north: number, rings: number[][]];
type Country = [id: string, nameEn: string, nameEs: string, polygons: Polygon[]];
type City = [...Country, longitude: number, latitude: number];
type IndexedPlace = { place: VisitedPlace; polygon: Polygon; centre?: Coordinate };

let grid: Map<number, IndexedPlace[]> | undefined;
const size = 5;
const column = (longitude: number) => Math.floor((longitude + 180) / size);
const row = (latitude: number) => Math.floor((latitude + 90) / size);

function buildGrid() {
  // El fitxer gran només es carrega quan arriba la primera posició.
  const data = require('../../assets/atlas-places.json') as { countries: Country[]; cities: City[] };
  const result = new Map<number, IndexedPlace[]>();
  function add(place: VisitedPlace, polygons: Polygon[], centre?: Coordinate) {
    for (const polygon of polygons) {
      const [west, south, east, north] = polygon;
      const item = { place, polygon, centre };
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

export function placesAt(point: Coordinate) {
  grid ??= buildGrid();
  const { longitude: x, latitude: y } = point;
  const possible = grid.get(row(y) * 100 + column(x)) ?? [];
  const countries = new Map<string, VisitedPlace>();
  const cities = new Map<string, VisitedPlace>();
  for (const { place, polygon: [west, south, east, north, rings], centre } of possible) {
    if (x < west || x > east || y < south || y > north || (centre && distanceMeters(centre, point) > 5_000)) continue;
    if (!insideRing(x, y, rings[0])) continue;
    if (rings.slice(1).some((hole) => insideRing(x, y, hole))) continue;
    (place.kind === 'country' ? countries : cities).set(place.id, place);
  }
  if (countries.size !== 1) return [];
  return [...countries.values(), ...(cities.size === 1 ? cities.values() : [])];
}
