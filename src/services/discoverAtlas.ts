// Prioritza les oportunitats locals. La cerca i els suggeriments només llegeixen dades.
import { database } from '../database/database';
import { territoryCandidates } from '../database/discoveryLedger';
import { landmarkVisits } from '../database/landmarkVisits';
import { territorialProgress } from '../database/unlocks';
import { localCatalogs, packageStatus, searchTerritories, worldCountries } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import type { Territory } from '../geography/model';
import type { Language } from '../i18n/strings';
import { isVisitableLandmark, type LandmarkRow, nearbyLandmarks, searchLandmarks, territoryLandmarks } from '../landmarks/catalog';
import type { ExplorationScope, Fix, SavedMarker } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { catalogMatchRank, catalogName, catalogNameQuery } from '../utils/catalogNames';

export function landmarkPosition(place: LandmarkRow) {
  return { latitude: place.lat, longitude: place.lon };
}

export function atlasCoordinates(latitude: number, longitude: number, key = Date.now().toString()) {
  return { placeLat: String(latitude), placeLon: String(longitude), placeFocus: key };
}

export type TerritoryProgress = NonNullable<Awaited<ReturnType<typeof territorialProgress>>>;

export async function discoverNearby(scope: ExplorationScope, fix?: Fix, current = () => true) {
  const [match, observed] = await Promise.all([fix && locateTerritories(fix), territoryCandidates(scope)]);
  const ambiguousCountry = match?.ambiguousKinds.includes('country');
  const nation = ambiguousCountry ? undefined : match?.country;
  const territories = nation && match ? match.territories : [];
  const region = ['group', 'county', 'province', 'region', 'zone'].map((kind) => territories.find((entry) => entry.kind === kind)).find(Boolean);
  const localIds = [...new Set([region?.id, nation?.id, ...territories.map(({ id }) => id)])]
    .filter((id): id is string => !!id);
  const historicalIds = observed.map(({ id }) => id).filter((id) => !localIds.includes(id));
  const choices = async (ids: string[]) => current() ? await Promise.all(ids.map((id) => territorialProgress(id, scope))) : [];
  const [local, historical] = await Promise.all([choices(localIds.slice(0, 6)), choices(historicalIds.slice(0, 3))]);
  const recommendations = rankTerritoryGoals(local).slice(0, 3);
  const unfinished = rankTerritoryGoals(historical).slice(0, 3);
  const missing = !!nation && (packageStatus(nation.country) === 'available' || packageStatus(nation.country, 'landmarks') === 'available');
  const context = { recommendations, unfinished, region, nation, missing };
  if (!fix || !current()) return { ...context, near: [], regional: [], references: [] };
  const [places, targets] = await Promise.all([
    nearbyLandmarks(fix, 25_000, nation?.country),
    nation ? territoryLandmarks(nation.country, (region ?? nation).id) : null,
  ]);
  const possible = places.filter(({ place }) => place.category !== 'city' && isVisitableLandmark(place)).map(({ place }) => place);
  const regionalTargets = targets?.places.filter((place) => place.eligible && isVisitableLandmark(place)) ?? [];
  const stamp = await landmarkVisits([...new Set([...possible, ...regionalTargets].map(({ id }) => id))], scope);
  const distance = (place: LandmarkRow) => distanceMeters(fix, landmarkPosition(place));
  const rank = (a: LandmarkRow, b: LandmarkRow) => distance(a) - distance(b) || b.score - a.score || a.id.localeCompare(b.id);
  const near = possible.filter((place) => !stamp.has(place.id)).slice(0, 4);
  const visible = new Set(near.map(({ id }) => id));
  const regional = regionalTargets.filter((place) => !stamp.has(place.id) && !visible.has(place.id)).sort(rank).slice(0, 4);
  const references = [...new Map([...(targets?.references ?? []), ...places.map(({ place }) => place).filter(({ category }) => category === 'city')]
    .map((place) => [place.id, place])).values()].sort(rank).slice(0, 3);
  return { ...context, near, regional, references };
}

export function rankTerritoryGoals(choices: (TerritoryProgress | null)[]) {
  // El percentatge ja ve del motor. Un territori revelat pot tenir objectius propis pendents.
  return choices.filter((entry): entry is TerritoryProgress => !!entry && !entry.saved && !!entry.nearest && entry.percent > 0)
    .sort((a, b) => b.percent - a.percent || a.entry.id.localeCompare(b.entry.id));
}

export async function searchAtlas(value: string, scope: ExplorationScope, current = () => true, territoriesOnly = false) {
  const term = catalogName(value);
  const empty = { territories: [], places: [], markers: [], countryNames: new Map<string, Territory>(),
    detailCountry: undefined, needsDetail: false };
  if (term.length < 2 || !current()) return empty;
  const geoCodes = new Set(localCatalogs('geography'));
  const placeCodes = new Set(territoriesOnly ? [] : localCatalogs('landmarks'));
  const places = new Map<string, LandmarkRow>();
  const entries = new Map<string, Territory>();
  const add = <T extends { id: string }>(into: Map<string, T>, rows: T[] | null) => {
    for (const row of rows ?? []) into.set(row.id, row);
  };
  const names = catalogNameQuery(term, ['name']);
  const [world, knownPlaces, markers, countries] = await Promise.all([
    searchTerritories(term), territoriesOnly ? null : searchLandmarks(term), territoriesOnly ? [] : database(scope).then((db) => db.getAllAsync<SavedMarker>(
      `SELECT id,name,category,latitude,longitude FROM markers WHERE ${names.where} ORDER BY ${names.rank},name,id LIMIT 12`, ...names.values)),
    worldCountries(),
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
      if (geoCodes.has(code)) add(entries, await searchTerritories(term, code));
      if (current() && placeCodes.has(code)) add(places, await searchLandmarks(term, code));
    }));
  }
  if (!current()) return empty;
  const exact = countries.find((country) => catalogMatchRank(term, country) < 2 || catalogName(country.country) === term);
  const sort = (a: Territory | LandmarkRow, b: Territory | LandmarkRow) => catalogMatchRank(term, a) - catalogMatchRank(term, b);
  const countryNames = new Map(countries.map((country) => [country.country, country]));
  const territoryMatches = [...entries.values()].sort((a, b) => sort(a, b) || a.en.localeCompare(b.en) || a.id.localeCompare(b.id)).slice(0, 18);
  const placeMatches = [...places.values()].sort((a, b) => sort(a, b) || b.score - a.score || a.id.localeCompare(b.id)).slice(0, 16);
  return { territories: territoryMatches, places: placeMatches, markers, countryNames, detailCountry: exact?.country,
    needsDetail: !!exact && (packageStatus(exact.country) === 'available' || packageStatus(exact.country, 'landmarks') === 'available') };
}

export function continentName(continent: string | undefined, language: Language) {
  const english = continent ?? '';
  if (language === 'en') return english;
  const names: Record<string, string> = { Europe: 'Europa', Africa: 'África', 'North America': 'América del Norte',
    'South America': 'América del Sur', Oceania: 'Oceanía', Antarctica: 'Antártida', Asia: 'Asia',
    'Seven seas (open ocean)': 'Océano abierto' };
  return names[english] ?? english;
}
