// Calcula la cadència del GPS a partir de les mostres natives, sense activar cap sensor extra.
import type { Fix, TrackingProfile } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

export const trackingCadence = {
  foreground: { distanceInterval: 0, timeInterval: 2_500 },
  background: { distanceInterval: 0, timeInterval: 3_500 },
  battery: { distanceInterval: 14, timeInterval: 3_500, deferredUpdatesDistance: 0, deferredUpdatesInterval: 12_000 },
} satisfies Record<TrackingProfile, { distanceInterval: number; timeInterval: number; deferredUpdatesDistance?: number; deferredUpdatesInterval?: number }>;

// Una visita també pot passar sense caminar. La distància zero deixa que arribin lectures en repòs.
export const restingCadence = { distanceInterval: 0, timeInterval: 5_000 };
export const fastCadence = { distanceInterval: 5, timeInterval: 1_000 };
type Motion = 'normal' | 'resting' | 'fast';
type Sample = Fix & { speed?: number | null };
export type MotionState = { mode: Motion; last?: Sample; quietSince?: number; fastSince?: number; slowSince?: number };

export function observeMotion(state: MotionState, fix: Sample): MotionState {
  const previous = state.last;
  if (fix.accuracy === null || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > 16 ||
    (previous && fix.timestamp <= previous.timestamp)) return state;
  if (!previous || fix.timestamp - previous.timestamp > 20_000) return { mode: 'normal', last: fix };
  const elapsed = (fix.timestamp - previous.timestamp) / 1_000;
  const distance = distanceMeters(previous, fix);
  const speed = fix.speed != null && Number.isFinite(fix.speed) && fix.speed >= 0
    ? Math.max(fix.speed, Math.max(0, distance - fix.accuracy) / elapsed)
    : Math.max(0, distance - fix.accuracy) / elapsed;
  if (speed > 65) return state;
  const quietSince = speed < 0.6 && distance <= Math.max(6, fix.accuracy) ? state.quietSince ?? previous.timestamp : undefined;
  const fastSince = speed >= 7 ? state.fastSince ?? fix.timestamp : undefined;
  const slowSince = speed < 4 ? state.slowSince ?? fix.timestamp : undefined;
  let mode = state.mode;
  if (fastSince !== undefined && fix.timestamp - fastSince >= 4_000) mode = 'fast';
  else if (quietSince !== undefined && fix.timestamp - quietSince >= 40_000) mode = 'resting';
  else if ((mode === 'resting' && quietSince === undefined) ||
    (mode === 'fast' && slowSince !== undefined && fix.timestamp - slowSince >= 12_000)) mode = 'normal';
  return { mode, last: fix, quietSince, fastSince, slowSince };
}
