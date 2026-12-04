// Prioritza les oportunitats locals. La cerca i els suggeriments només llegeixen dades.
import { database } from '../database/database';
import { territoryCandidates } from '../database/discoveryLedger';
import { landmarkVisits } from '../database/landmarkVisits';
import { territorialProgress } from '../database/unlocks';
import { localCatalogs, packageStatus, searchTerritories, worldCountries } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import type { Territory } from '../geography/model';
import type { Language } from '../i18n/strings';
import { type LandmarkRow, searchLandmarks, territoryLandmarks, visibleLandmarks } from '../landmarks/catalog';
import type { ExplorationScope, Fix, SavedMarker } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

export function landmarkPosition(place: LandmarkRow) {
  return { latitude: place.lat, longitude: place.lon };
}

export function isVisitableLandmark(place: LandmarkRow) {
  return place.dwell > 0 && (place.access === 'public' || place.access === 'exterior');
}

export function atlasCoordinates(latitude: number, longitude: number, key = Date.now().toString()) {
  return { placeLat: String(latitude), placeLon: String(longitude), placeFocus: key };
}

export type TerritoryProgress = NonNullable<Awaited<ReturnType<typeof territorialProgress>>>;

export async function discoverNearby(scope: ExplorationScope, fix?: Fix) {
  const [match, observed] = await Promise.all([fix && locateTerritories(fix), territoryCandidates(scope)]);
  const nation = match?.country;
  const region = match?.territories.find(({ kind }) => ['group', 'region', 'county', 'province'].includes(kind))
    ?? match?.territories.find(({ kind }) => kind === 'zone');
  const codes = [...new Set([region?.id, ...match?.territories.map(({ id }) => id) ?? [], ...observed.map(({ id }) => id)])]
    .filter((id): id is string => !!id).slice(0, 6);
  const choices = await Promise.all(codes.map((id) => territorialProgress(id, scope)));
  const recommendations = choices
    .filter((entry): entry is TerritoryProgress => !!entry && !entry.saved && entry.catalogReady && !!entry.nearest && entry.percent > 0)
    .sort((a, b) => b.percent - a.percent || a.entry.id.localeCompare(b.entry.id)).slice(0, 3);

  const missing = !!nation && (packageStatus(nation.country) === 'available' || packageStatus(nation.country, 'landmarks') === 'available');
  if (!fix) return { recommendations, region, nation, missing, near: [], regional: [], references: [] };
  const range = .24;
  const wide = range / Math.max(.08, Math.cos(fix.latitude * Math.PI / 180));
  const [places, targets] = await Promise.all([
    visibleLandmarks({ west: fix.longitude - wide, east: fix.longitude + wide,
      south: Math.max(-90, fix.latitude - range), north: Math.min(90, fix.latitude + range) }, 13, nation?.country),
    nation && (region || nation) ? territoryLandmarks(nation.country, (region ?? nation).id) : null,
  ]);
  const stamp = await landmarkVisits([...new Set([...places, ...targets?.places ?? []].map(({ id }) => id))], scope);
  const distance = (place: LandmarkRow) => distanceMeters(fix, landmarkPosition(place));
  const rank = (a: LandmarkRow, b: LandmarkRow) => distance(a) - distance(b) || b.score - a.score || a.id.localeCompare(b.id);
  const near = places.filter((place) => isVisitableLandmark(place) && !stamp.has(place.id) && distance(place) <= 25_000)
    .sort(rank).slice(0, 4);
  const visible = new Set(near.map(({ id }) => id));
  const regional = (targets?.places ?? []).filter((place) => place.eligible && isVisitableLandmark(place) &&
    !stamp.has(place.id) && !visible.has(place.id)).sort(rank).slice(0, 4);
  const references = [...new Map([...(targets?.references ?? []), ...places.filter(({ category }) => category === 'city')]
    .map((place) => [place.id, place])).values()].sort(rank).slice(0, 3);
  return { recommendations, region, nation, missing, near, regional, references };
}

export async function searchAtlas(value: string, scope: ExplorationScope, current = () => true) {
  const term = value.replace(/[\\%_]/g, '').trim();
  const empty = { territories: [], places: [], markers: [], needsDetail: false };
  if (term.length < 2 || !current()) return empty;
  const geoCodes = localCatalogs('geography');
  const placeCodes = localCatalogs('landmarks');
  const places = new Map<string, LandmarkRow>();
  const entries = new Map<string, Territory>();
  const add = <T extends { id: string }>(into: Map<string, T>, rows: T[] | null) => {
    for (const row of rows ?? []) into.set(row.id, row);
  };
  const [world, knownPlaces, markers] = await Promise.all([
    searchTerritories(term), searchLandmarks(term),
    (await database(scope)).getAllAsync<SavedMarker>('SELECT id,name,category,latitude,longitude FROM markers WHERE name LIKE ? ORDER BY name,id LIMIT 12', `%${term}%`),
  ]);
  if (!current()) return empty;
  add(entries, world);
  add(places, knownPlaces);
  // Un grup petit de connexions evita obrir tots els paquets d'un viatger alhora.
  const catalogs = [...new Set([...geoCodes, ...placeCodes])];
  for (let offset = 0; offset < catalogs.length; offset += 3) {
    // Una cerca cancel·lada no ha d'obrir més paquets.
    if (!current()) return empty;
    await Promise.all(catalogs.slice(offset, offset + 3).map(async (code) => {
      if (geoCodes.includes(code)) add(entries, await searchTerritories(term, code));
      if (current() && placeCodes.includes(code)) add(places, await searchLandmarks(term, code));
    }));
  }
  if (!current()) return empty;
  const countries = await worldCountries();
  const normalized = term.toLocaleLowerCase();
  const exact = countries.find(({ en, es, country }) => [en, es, country].some((item) => item.toLocaleLowerCase() === normalized));
  const sorter = (row: { en: string; es: string }) => [row.en, row.es].some((name) => name.toLocaleLowerCase().startsWith(normalized)) ? 0 : 1;
  const territoryMatches = [...entries.values()].sort((a, b) => sorter(a) - sorter(b) ||
    Number(b.kind === 'country') - Number(a.kind === 'country') || a.id.localeCompare(b.id)).slice(0, 18);
  const placeMatches = [...places.values()].sort((a, b) => sorter(a) - sorter(b) || b.score - a.score || a.id.localeCompare(b.id)).slice(0, 16);
  return { territories: territoryMatches, places: placeMatches, markers,
    needsDetail: !!exact && (packageStatus(exact.country) === 'available' || packageStatus(exact.country, 'landmarks') === 'available') };
}

export function continentName(continent: string | undefined, language: Language) {
  const english = continent ?? '';
  if (language === 'en') return english;
  const names: Record<string, string> = { Europe: 'Europa', Africa: 'África', 'North America': 'América del Norte',
    'South America': 'América del Sur', Oceania: 'Oceanía', Antarctica: 'Antártida', Asia: 'Asia' };
  return names[english] ?? english;
}
