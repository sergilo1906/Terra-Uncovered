// Comprova els estats de benvinguda i les celebracions sense crear dades personals.
import type { DiscoveryEntry, DiscoveryReview } from '../src/database/discoveryPresentations';
import { discoveryBrief, wantsCelebration } from '../src/services/discoveryBrief';
import { restoredWelcome } from '../src/services/onboarding';
import { formatArea, formatDistance } from '../src/utils/format';

const snapshot: DiscoveryReview = {
  generation: 'fixture', area: 0, millimeters: 0, previousArea: 0, previousMillimeters: 0, entries: [], total: 0,
};
function event(id: string, kind: DiscoveryEntry['kind']): DiscoveryEntry {
  return { id, entity: id, kind, occurred_at: 300, announced: 0, reviewed: 0, category: null, country: null, en: null, es: null };
}

test('resumes permission explanation and accepts existing or restored progress without repeating onboarding', () => {
  expect(restoredWelcome({}, false)).toBe('story');
  expect(restoredWelcome({ welcomeStage: 'location' }, false)).toBe('location');
  expect(restoredWelcome({ welcomeStage: 'complete' }, false)).toBe('complete');
  expect(restoredWelcome({ welcomed: 'true', welcomeStage: 'location' }, false)).toBe('complete');
  expect(restoredWelcome({ welcomeStage: 'location' }, true)).toBe('complete');
  expect(restoredWelcome({ welcomeStage: '{"bad":1}' }, false)).toBe('story');
});

test('formats only the newly committed area and independent unique distance', () => {
  const update = discoveryBrief({ ...snapshot, area: 3_900, previousArea: 900, millimeters: 400_000, previousMillimeters: 200_000 });
  expect(update).toMatchObject({ area: 3000, meters: 200, level: 1, hasNews: true });
  expect(formatArea(update.area, 'es', 'metric')).toMatch(/m²/);
  expect(formatDistance(update.meters, 'en', 'imperial')).toMatch(/ft/);
  expect(discoveryBrief(snapshot).hasNews).toBe(false);
  expect(discoveryBrief({ ...snapshot, previousArea: 400, previousMillimeters: 100 }).hasNews).toBe(false);
});

test('groups a first badge and ordinary discoveries, and distinguishes other extraordinary milestones', () => {
  const first = event('achievement:firstTitle', 'achievement');
  const stamp = event('place:test', 'place');
  const country = event('country:test', 'country');
  expect(discoveryBrief({ ...snapshot, area: 3000, total: 3, entries: [stamp, country, first] }))
    .toMatchObject({ level: 3, first, featured: first });
  expect(discoveryBrief({ ...snapshot, area: 3000, previousArea: 3000, total: 2, entries: [stamp, country] }))
    .toMatchObject({ level: 3, first: undefined, featured: country });
  expect(discoveryBrief({ ...snapshot, total: 1, entries: [stamp] }).level).toBe(2);
  expect(discoveryBrief({ ...snapshot, area: 100_000 }).rank?.en).toBe('Walker');
});

test('keeps already announced and disabled discovery feedback quiet', () => {
  const place = event('place:test', 'place');
  expect(wantsCelebration(place, false, true)).toBe(false);
  expect(wantsCelebration(place, true, false)).toBe(true);
  expect(wantsCelebration({ ...place, announced: 1 }, true, true)).toBe(false);
  expect(wantsCelebration(event('expedition:1', 'expedition'), true, true)).toBe(false);
});
