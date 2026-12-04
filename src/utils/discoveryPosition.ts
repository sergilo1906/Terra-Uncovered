// Tria una posició recent per a recomanacions; mai no barreja la ubicació real amb la simulació.
import type { ExplorationScope, Fix } from '../types/exploration';

export const discoveryPositionLifetime = 120_000;

export function discoveryPosition(scope: ExplorationScope, recorded: Fix | null | undefined,
  located: Fix | undefined, now = Date.now()): Fix | undefined {
  const valid = (fix: Fix | null | undefined): fix is Fix => !!fix &&
    Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90 &&
    Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180 &&
    fix.accuracy !== null && Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 1_000 &&
    Number.isSafeInteger(fix.timestamp) && fix.timestamp >= 0;
  if (scope === 'simulation') return valid(recorded) ? recorded : undefined;
  const recent = (fix: Fix | null | undefined): fix is Fix => valid(fix) &&
    now - fix.timestamp < discoveryPositionLifetime && fix.timestamp <= now + 2_000;
  const saved = recent(recorded) ? recorded : undefined;
  const manual = recent(located) ? located : undefined;
  return saved && (!manual || saved.timestamp >= manual.timestamp) ? saved : manual;
}
