// Cobreix les vies alternatives, els llindars i la tolerància espacial del recorregut.
import { alreadyTraveled, splitDistance } from '../src/unlock/distance';
import { exploreFix } from '../src/exploration/engine';
import { currentCatalogId, equivalents } from '../src/geography/model';
import { evaluateCountry, evaluateTerritory, mmPerKm, rulesForTerritory, unlockProgress, unlockRulesVersion } from '../src/unlock/rules';
import config from '../tools/geography/config/rules.json';
import sharedRules from './fixtures/territorial-rules.json';

const catalonia = rulesForTerritory('region:ESP:CT', 'region', 32_113, 10, 4)!;
const empty = { mm: 0, landmarks: 0, subdivisions: 0, references: 1, referenceVisited: false };
const evaluation = (evidence: Partial<typeof empty>) => unlockProgress(evaluateTerritory(catalonia, { ...empty, ...evidence }).methods, true);

test('Catalonia permits any single eligible method and observes exact millimeter thresholds', () => {
  expect(evaluation({ landmarks: 3, subdivisions: 2 }).completed).toBe('adventurer');
  expect(evaluation({ landmarks: 3, subdivisions: 1 }).completed).toBeUndefined();
  expect(evaluation({ mm: 59.9 * mmPerKm, referenceVisited: true }).completed).toBeUndefined();
  expect(evaluation({ mm: 60 * mmPerKm - 1, referenceVisited: true })).toMatchObject({ percent: 99, completed: undefined });
  expect(evaluation({ mm: 60 * mmPerKm, referenceVisited: true }).completed).toBe('explorer');
  expect(evaluation({ mm: 60 * mmPerKm }).completed).toBeUndefined();
  expect(evaluation({ mm: 120 * mmPerKm - 1 }).percent).toBe(99);
  expect(evaluation({ mm: 120 * mmPerKm }).completed).toBe('traveler');
  expect(evaluation({ mm: 40 * mmPerKm, referenceVisited: true, landmarks: 2, subdivisions: 2 }).completed).toBeUndefined();
});

test('a permanent award stays at 100% after the rules and sites change', () => {
  const current = evaluateTerritory({ ...catalonia, landmarkCount: 9, travelerMm: 900 * mmPerKm }, empty);
  expect(unlockProgress(current.methods, true, { method: 'adventurer', unlocked_at: 1,
    rules_version: 1, catalog_version: 1, requirements: '{}' })).toMatchObject({ state: 'unlocked', percent: 100 });
});

test.each(sharedRules.distance)(
  'matches the shared base requirements for $id at $area km²', ({ id, kind, area, expected: [landmarks, explorer, traveler] }) => {
    expect(rulesForTerritory(id, kind, area, 100, 100)).toMatchObject({
      landmarkCount: landmarks, explorerMm: explorer * mmPerKm, travelerMm: traveler * mmPerKm,
    });
    expect(unlockRulesVersion).toBe(sharedRules.rulesVersion);
  },
);

test('shares the zone boundaries and national thresholds with the generator', () => {
  const zonesFor = (area: number) => config.zoneThresholds.find(([limit]) => area <= limit)?.[1] ?? config.largestZoneCount;
  for (const [limit, inside, outside] of sharedRules.zoneLimits) {
    expect(zonesFor(limit)).toBe(inside);
    expect(zonesFor(limit + 0.001)).toBe(outside);
  }
  for (const [zones, capitalThreshold] of sharedRules.national) {
    if (zones === null) throw new Error('Missing number of zones');
    const result = evaluateCountry(zones, 0, false, 1);
    expect(result.methods[0].available ? result.required : null).toBe(capitalThreshold);
  }
});

test('follows consecutive renames, while a split or a cycle keeps the historical identity', () => {
  const names = { old: ['middle'], middle: ['current'], current: ['current'],
    beforeSplit: ['split'], split: ['north', 'south'], loopA: ['loopB'], loopB: ['loopA'] };
  expect(currentCatalogId('old', names)).toBe('current');
  expect(equivalents('old', names)).toEqual(['current', 'old', 'middle']);
  expect(equivalents('north', names)).toEqual(['north']);
  expect(currentCatalogId('beforeSplit', names)).toBe('beforeSplit');
  expect(currentCatalogId('loopA', names)).toBe('loopA');
});

test('adapts small areas, poorly documented sites and the Cork group without disabling the traveler method', () => {
  const small = rulesForTerritory('zone:VAT:WHOLE', 'zone', .51, 0, 0)!;
  expect(small).toMatchObject({ explorerMm: .7 * mmPerKm, travelerMm: 1.4 * mmPerKm, landmarkCount: 0 });
  expect(evaluateTerritory(small, { ...empty, references: 0 }).methods.map(({ available }) => available)).toEqual([false, false, true]);
  expect(rulesForTerritory('group:IRL:CORK', 'group', 7504, 3, 2)).toEqual({ explorerMm: 25 * mmPerKm,
    travelerMm: 50 * mmPerKm, landmarkCount: 3, subdivisions: 1 });
});

test.each([[1,1], [2,2], [3,2], [4,3], [5,4], [6,4], [8,6], [12,8], [16,11], [24,16]])(
  'requires both conditions or all own zones for a %i-zone country', (zones, twoThirds) => {
    const done = (own: number, capital: boolean) => evaluateCountry(zones, own, capital, 2).methods.find(({ complete, available }) => complete && available)?.method;
    expect(evaluateCountry(zones, 0, false, 2).required).toBe(twoThirds);
    expect(done(twoThirds - 1, true)).toBeUndefined();
    expect(done(zones, false)).toBe('all-zones');
    if (twoThirds < zones) {
      expect(done(twoThirds, false)).toBeUndefined();
      expect(done(twoThirds, true)).toBe('zone-capital');
    }
  },
);

const at = (x: number, y: number) => ({ latitude: y / 111_195, longitude: x / 111_195 });
const distance = (pieces: ReturnType<typeof splitDistance>) => pieces.reduce((sum, line) => sum + line.millimeters, 0) / 1000;

test('deduplicates both directions with GPS noise, retains a parallel street and clips partial overlap', () => {
  const first = splitDistance(at(0, 0), at(100, 0));
  expect(distance(first)).toBeCloseTo(100, 1);
  expect(first.every((line) => alreadyTraveled(line, first))).toBe(true);
  expect(splitDistance(at(100, 4), at(0, 4)).every((line) => alreadyTraveled(line, first))).toBe(true);
  expect(splitDistance(at(0, 20), at(100, 20)).every((line) => !alreadyTraveled(line, first))).toBe(true);
  expect(splitDistance(at(50, -50), at(50, 50)).every((line) => !alreadyTraveled(line, first))).toBe(true);
  const partial = splitDistance(at(50, 0), at(150, 0)).filter((line) => !alreadyTraveled(line, first));
  expect(Math.abs(distance(partial) - 50)).toBeLessThan(6);
  expect(splitDistance(at(0, 0), at(0, 0))).toEqual([]);
  expect(splitDistance(at(0, 0), at(400, 0))).toEqual([]);
});

test('matches a short return path across the antimeridian', () => {
  const a = { latitude: 4, longitude: 179.9998 }, b = { latitude: 4, longitude: -179.9998 };
  const first = splitDistance(a, b);
  expect(distance(first)).toBeGreaterThan(40);
  expect(splitDistance(b, a).every((line) => alreadyTraveled(line, first))).toBe(true);
});

test('keeps the measured 11 m tolerance and recognizes repeated curved routes in both directions', () => {
  const road = splitDistance(at(0, 0), at(100, 0));
  expect(splitDistance(at(0, 10), at(100, 10)).every((line) => alreadyTraveled(line, road))).toBe(true);
  expect(splitDistance(at(0, 12), at(100, 12)).every((line) => !alreadyTraveled(line, road))).toBe(true);
  const circle = Array.from({ length: 13 }, (_, index) => {
    const radians = index * Math.PI / 6;
    return at(22 * Math.cos(radians), 22 * Math.sin(radians));
  });
  const route = (points: typeof circle) => points.slice(1).flatMap((point, index) => splitDistance(points[index], point));
  const roundabout = route(circle);
  expect(route([...circle].reverse()).every((line) => alreadyTraveled(line, roundabout))).toBe(true);
});

test('allows a consistent fast ground segment with precise speed and altitude evidence', () => {
  const previous = { ...at(0, 0), timestamp: 1, accuracy: 5 };
  const next = { ...at(280, 0), timestamp: 3501, accuracy: 5, speed: 80, altitude: 250, altitudeAccuracy: 15 };
  expect(exploreFix(previous, next)?.meters).toBeCloseTo(280, 0);
  expect(exploreFix(previous, { ...next, altitudeAccuracy: 100 })).toBeNull();
  expect(exploreFix(previous, { ...next, timestamp: 65_001 })?.meters).toBe(0);
});
