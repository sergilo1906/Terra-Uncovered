// Avalua cada via per separat. Els metres només compten si s'han desat com a recorregut nou.
import config from '../../tools/geography/config/rules.json';

const options = config.territorialUnlock;
export const unlockRulesVersion = options.version;
export const mmPerKm = 1_000_000;
export type UnlockMethod = 'adventurer' | 'explorer' | 'traveler' | 'zone-capital' | 'all-zones';
export type UnlockRecord = { unlocked_at: number; method: UnlockMethod; rules_version: number; catalog_version: number; requirements: string };

export interface UnlockRules {
  landmarkCount: number;
  subdivisions: number;
  explorerMm: number;
  travelerMm: number;
}

export function rulesForTerritory(id: string, kind: string, area: number, available: number, spread: number, population?: number): UnlockRules | null {
  const village = kind === 'municipality' && population && population <= options.localityPopulation;
  const override = (options.kindOverrides as Record<string, string>)[id];
  const type = override ?? (village ? 'village' : kind === 'district' ? 'comarca' : kind);
  const standard = (config.unlock as Record<string, number[]>)[type];
  if (!standard || !Number.isFinite(area) || area <= 0) return null;
  const [landmarks, normalExplorer, normalTraveler] = standard;
  const zoneKm = options.zoneDistance.find(([limit]) => area <= limit)?.[1] ?? options.largestZoneDistance;
  const explorer = type === 'zone' ? zoneKm : normalExplorer;
  const traveler = type === 'zone' ? zoneKm * 2 : normalTraveler;
  const areaLimit = Math.max(options.minimumDistanceKm, Math.round(Math.sqrt(area) * 20) / 10);
  const landmarkCount = Math.min(area < 1 ? 1 : landmarks, available);
  const diverse = options.diversityKinds.includes(type) && area >= options.minimumDiversityAreaKm2;
  const expected = (options.diversityOverrides as Record<string, number>)[id] ?? (diverse ? 2 : 1);
  return { landmarkCount, subdivisions: landmarkCount ? Math.max(1, Math.min(landmarkCount, expected, spread)) : 0,
    explorerMm: Math.round(Math.min(explorer, areaLimit / 2) * mmPerKm),
    travelerMm: Math.round(Math.min(traveler, areaLimit) * mmPerKm) };
}

const fraction = (value: number, goal: number) => goal > 0 ? Math.min(1, value / goal) : 0;
function route(method: UnlockMethod, proportion: number, complete: boolean, available = true) {
  return { method, available, complete, percent: available ? complete ? 100 : Math.min(99, Math.floor(100 * proportion)) : 0 };
}

export function evaluateTerritory(rules: UnlockRules, evidence: {
  mm: number; landmarks: number; subdivisions: number; references: number; referenceVisited: boolean;
}) {
  const sites = fraction(evidence.landmarks, rules.landmarkCount);
  const spread = rules.subdivisions <= 1 ? 1 : fraction(evidence.subdivisions, rules.subdivisions);
  const distance = fraction(evidence.mm, rules.explorerMm);
  const travel = fraction(evidence.mm, rules.travelerMm);
  const remaining = { landmarks: Math.max(0, rules.landmarkCount - evidence.landmarks),
    subdivisions: rules.subdivisions <= 1 ? 0 : Math.max(0, rules.subdivisions - evidence.subdivisions),
    explorerMm: Math.max(0, rules.explorerMm - evidence.mm), travelerMm: Math.max(0, rules.travelerMm - evidence.mm),
    reference: !evidence.referenceVisited };
  const methods = [route('adventurer', Math.min(sites, spread), sites === 1 && spread === 1, rules.landmarkCount > 0),
    route('explorer', (distance + Number(evidence.referenceVisited)) / 2, distance === 1 && evidence.referenceVisited, evidence.references > 0),
    route('traveler', travel, travel === 1)];
  return { methods, remaining };
}

export function evaluateCountry(total: number, ownZones: number, capitalVisited: boolean, capitals: number) {
  const required = Math.ceil(total * 2 / 3);
  const amount = fraction(ownZones, required);
  return { required, methods: [
    route('zone-capital', (amount + Number(capitalVisited)) / 2, amount === 1 && capitalVisited, total > 1 && capitals > 0),
    route('all-zones', fraction(ownZones, total), total > 0 && ownZones >= total, total > 0),
  ] };
}

export function unlockProgress(methods: ReturnType<typeof route>[], present: boolean, saved?: UnlockRecord | null) {
  const nearest = methods.filter(({ available }) => available).reduce<ReturnType<typeof route> | null>(
    (best, item) => !best || item.percent > best.percent ? item : best, null);
  return { nearest: nearest?.method, percent: saved ? 100 : nearest?.percent ?? 0,
    state: saved ? 'unlocked' as const : present ? 'exploring' as const : 'unknown' as const,
    completed: methods.find(({ available, complete }) => available && complete)?.method };
}
