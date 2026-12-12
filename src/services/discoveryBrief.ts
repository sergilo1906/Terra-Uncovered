// Decideix la importància dels fets existents i calcula només diferències confirmades.
import type { DiscoveryEntry, DiscoveryReview } from '../database/discoveryPresentations';
import { explorationLevel } from './achievements';

export function discoveryBrief(snapshot: DiscoveryReview) {
  const area = Math.max(0, snapshot.area - snapshot.previousArea);
  const meters = Math.max(0, snapshot.millimeters - snapshot.previousMillimeters) / 1000;
  const before = explorationLevel(snapshot.previousArea);
  const after = explorationLevel(snapshot.area);
  const rank = after.number > before.number ? after.current : undefined;

  const first = snapshot.previousArea === 0 && snapshot.area > 0
    ? snapshot.entries.find(({ id }) => id === 'achievement:firstTitle') : undefined;
  const featured = first ?? snapshot.entries.find(({ kind, category }) => kind === 'country' || kind === 'collection' ||
    kind === 'territory' && category === 'country') ?? snapshot.entries[0];
  const level = first || rank || featured?.kind === 'country' || featured?.kind === 'collection' ||
    (featured?.kind === 'territory' && featured.category === 'country') ? 3 : featured ? 2 : 1;
  return { area, meters, first, featured, rank, level, hasNews: !!(area || meters || snapshot.total) };
}

export function wantsCelebration(entry: DiscoveryEntry, places: boolean, territories: boolean) {
  if (entry.announced) return false;
  if (entry.kind === 'place' || entry.kind === 'city' || entry.kind === 'region') return places;
  if (entry.kind === 'territory' || entry.kind === 'country') return territories;
  return entry.kind !== 'expedition';
}
