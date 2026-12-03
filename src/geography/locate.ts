// Identifica una ubicació sense xarxa, tant des de l'atles com des de la tasca de GPS.
import type { Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import { catalogCandidates, catalogRevision, packageStatus } from './catalog';
import { matchingParts } from './contains';
import { type GeographicMatch, type Territory, territory } from './model';

const searchMeters = 240;
const basicBoundaryMargin = 60;
const detailedBoundaryMargin = 12;
const cacheAgeMs = 60_000;

let recent: { point: Fix; clearance: number; result: GeographicMatch; detail: string; revision: number } | null = null;

export function invalidateGeographicLookup() { recent = null; }

export async function locateTerritories(fix: Fix): Promise<GeographicMatch> {
  const empty = { timestamp: fix.timestamp, territories: [], ambiguousKinds: [] };
  const { latitude, longitude, accuracy, timestamp } = fix;
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
    !Number.isSafeInteger(timestamp) || timestamp < 0 || accuracy === null || !Number.isFinite(accuracy) || accuracy < 0) {
    return { ...empty, status: 'unknown' };
  }
  if (accuracy > 65) return { ...empty, status: 'ambiguous', ambiguousKinds: ['accuracy'] };
  const worldMargin = Math.max(accuracy, basicBoundaryMargin);
  const cachedCountry = recent?.result.country?.country;
  if (recent && cachedCountry && Math.abs(latitude) < 85 && Math.abs(timestamp - recent.point.timestamp) <= cacheAgeMs &&
    recent.detail === packageStatus(cachedCountry) && recent.revision === catalogRevision(cachedCountry) &&
    distanceMeters(fix, recent.point) + worldMargin + 4 < recent.clearance) {
    return { ...recent.result, timestamp };
  }

  try {
    const available = await catalogCandidates('world', fix, searchMeters);
    if (!available) return { ...empty, status: 'unavailable' };
    const world = matchingParts(fix, available, worldMargin, searchMeters);
    const atPoint = available.filter(({ id }) => world.inside.has(id));
    const countries = new Map(atPoint.filter(({ kind }) => kind === 'country').map((row) => [row.id, row]));
    const disputes = [...new Set(atPoint.filter(({ kind }) => kind === 'dispute').map(({ id }) => id))];
    if (countries.size > 1 || world.uncertain.has('country') || (!countries.size && (disputes.length || world.uncertain.size))) {
      return { ...empty, status: 'ambiguous', ambiguousKinds: ['country'] };
    }
    const entry = countries.values().next().value;
    if (!entry) return { ...empty, status: 'unknown' };
    const country = territory(entry);
    const contested = disputes.length > 0 || world.uncertain.has('dispute');
    const base = { ...empty, country, continent: country.detail.continent, ...(contested ? { disputes } : {}) };
    const detail = packageStatus(country.country);
    const revision = catalogRevision(country.country);
    const polygons = await catalogCandidates(country.country, fix, searchMeters);
    if (!polygons) {
      if (contested) return { ...base, status: 'ambiguous', ambiguousKinds: ['country'] };
      const result = { ...base, status: 'missing-detail' } as const;
      recent = { point: fix, clearance: world.clearance, result, detail, revision };
      return result;
    }
    const local = matchingParts(fix, polygons, Math.max(accuracy, detailedBoundaryMargin), searchMeters);
    const layers = new Map<string, Map<string, Territory>>();
    for (const row of polygons) {
      if (!local.inside.has(row.id)) continue;
      let sameKind = layers.get(row.kind);
      if (!sameKind) layers.set(row.kind, sameKind = new Map());
      if (!sameKind.has(row.id)) sameKind.set(row.id, territory(row));
    }
    const territories: Territory[] = [];
    for (const [kind, hits] of layers) {
      if (hits.size > 1) local.uncertain.add(kind);
      else if (!local.uncertain.has(kind)) territories.push([...hits.values()][0]);
    }
    if (contested) local.uncertain.add('country');
    // Una línia provincial dubtosa no invalida un país ni una altra capa ja confirmada.
    const result = { ...base, status: local.uncertain.size ? 'ambiguous' : 'confirmed', territories,
      ambiguousKinds: [...local.uncertain].sort() } satisfies GeographicMatch;
    if (result.status === 'confirmed') recent = { point: fix, clearance: Math.min(world.clearance, local.clearance), result, detail, revision };
    return result;
  } catch {
    return { ...empty, status: 'unavailable' };
  }
}
