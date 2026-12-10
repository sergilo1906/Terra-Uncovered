// Calcula la cadència del GPS a partir de les mostres natives, sense activar cap sensor extra.
import type { Fix, GpsPower, TrackingProfile } from '../types/exploration';
import { FAST_GROUND_SPEED, MAX_GPS_ACCURACY_METERS } from '../exploration/config';
import { distanceMeters } from '../utils/geo';

export const trackingCadence = {
  foreground: { distanceInterval: 0, timeInterval: 2_500 },
  background: { distanceInterval: 0, timeInterval: 3_500 },
  battery: { distanceInterval: 14, timeInterval: 3_500, deferredUpdatesDistance: 0, deferredUpdatesInterval: 12_000 },
} satisfies Record<TrackingProfile, { distanceInterval: number; timeInterval: number; deferredUpdatesDistance?: number; deferredUpdatesInterval?: number }>;

export const fastCadence = { distanceInterval: 5, timeInterval: 1_000 };
type Motion = 'normal' | 'resting' | 'fast';
export type Activity = 'unknown' | 'stationary' | 'walking' | 'cycling' | 'vehicle' | 'rail' | 'airborne';
type Sample = Fix;
export type MotionState = { mode: Motion; last?: Sample; quietSince?: number; quietAnchor?: Sample; fastSince?: number; slowSince?: number;
  activity?: Activity; candidate?: Activity; candidateSince?: number; candidateOrigin?: Sample; observations?: number; groundSamples?: number };

export const expeditionIdleMs = 25 * 60_000;
export const expeditionGapMs = 75 * 60_000;
export const adaptationIntervalMs = 90_000;
const restObservationGapMs = 27_000;

export function isProbableFlight(fix: Sample) {
  const speed = fix.speed ?? -1;
  const height = fix.altitude ?? -Infinity;
  const heightAccuracy = fix.altitudeAccuracy ?? Infinity;
  return Number.isFinite(speed) && Number.isFinite(height) && heightAccuracy >= 0 && heightAccuracy <= 50 &&
    ((height >= 4_500 && speed >= 45) || (height >= 2_400 && speed >= 110));
}

export function travelEvidence(state: MotionState, fix: Sample) {
  const comparable = state.last && fix.timestamp - state.last.timestamp >= 3_000 && fix.timestamp - state.last.timestamp <= 20_000;
  const measured = comparable ? distanceMeters(state.last!, fix) * 1000 / (fix.timestamp - state.last!.timestamp) : 0;
  const speed = fix.speed != null && Number.isFinite(fix.speed) ? fix.speed : -1;
  const high = Math.max(speed, measured) > FAST_GROUND_SPEED;
  // Un salt aïllat sense velocitat nativa coherent el filtra el motor GPS; no el tractem com un vol sencer.
  const unsure = speed >= 110 || (high && speed >= FAST_GROUND_SPEED - 4 && (measured > 75 || (fix.altitude ?? 0) > 1_800));
  const lost = state.activity === 'airborne';
  const plausibleGround = (speed >= 0 ? speed <= 45 : !!comparable && measured <= 8) && (!comparable || measured <= 48);
  const groundSamples = lost && plausibleGround ? (state.groundSamples ?? 0) + 1 : 0;
  if (isProbableFlight(fix) || unsure || (lost && groundSamples < 3)) {
    return { flight: true, motion: { mode: 'normal', activity: 'airborne', last: fix, groundSamples } satisfies MotionState };
  }
  return { flight: false, motion: observeMotion(lost ? { mode: 'normal' } : state, fix) };
}

export function observeMotion(state: MotionState, fix: Sample): MotionState {
  const previous = state.last;
  if (fix.accuracy === null || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > MAX_GPS_ACCURACY_METERS ||
    (previous && fix.timestamp <= previous.timestamp)) return state;
  if (!previous || fix.timestamp - previous.timestamp > restObservationGapMs) return { mode: 'normal', last: fix };
  const elapsed = (fix.timestamp - previous.timestamp) / 1_000;
  const distance = distanceMeters(previous, fix);
  const uncertainty = Math.max(6, (previous.accuracy ?? 0) + fix.accuracy);
  const estimated = Math.max(0, distance - uncertainty) / elapsed;
  const speed = fix.speed != null && Number.isFinite(fix.speed) && fix.speed >= 0
    ? Math.max(fix.speed, estimated) : estimated;
  if (speed > FAST_GROUND_SPEED) return state;
  const locallyStill = speed < 0.6 && distance <= uncertainty;
  const nativeStill = fix.speed != null && fix.speed >= 0 && fix.speed <= 0.2;
  const quietAnchor = locallyStill ? state.quietAnchor ?? previous : nativeStill ? state.quietAnchor : undefined;
  // Un pas curt pot quedar dins del marge. Respecte de l'ancoratge, diversos passos poden demostrar moviment.
  const still = !!quietAnchor && distanceMeters(quietAnchor, fix) <= Math.max(6, (quietAnchor.accuracy ?? 0) + fix.accuracy);
  // El perfil d'estalvi demana punts cada 20 s en repòs. Admetem el retard només si el punt corrobora el repòs.
  // L'interval per unir dues petjades es comprova separadament al motor geogràfic.
  if (elapsed > 20 && !still) return { mode: 'normal', last: fix };
  const quietSince = still ? state.quietSince ?? previous.timestamp : undefined;
  const fastSince = speed >= 7 ? state.fastSince ?? fix.timestamp : undefined;
  const slowSince = speed < 4 ? state.slowSince ?? fix.timestamp : undefined;
  let mode = state.mode;
  if (fastSince !== undefined && fix.timestamp - fastSince >= 4_000) mode = 'fast';
  else if (quietSince !== undefined && fix.timestamp - quietSince >= 40_000) mode = 'resting';
  else if ((mode === 'resting' && quietSince === undefined) ||
    (mode === 'fast' && slowSince !== undefined && fix.timestamp - slowSince >= 12_000)) mode = 'normal';
  const candidate: Activity = quietSince !== undefined ? 'stationary' : speed < 2.5 ? 'walking' : speed < 8 ? 'cycling'
    : speed >= 46 && (fix.altitudeAccuracy ?? Infinity) <= 40 && (fix.altitude ?? Infinity) <= 1_400 ? 'rail' : 'vehicle';
  const same = candidate === state.candidate;
  const candidateSince = same ? state.candidateSince ?? fix.timestamp : fix.timestamp;
  const candidateOrigin = same ? state.candidateOrigin ?? previous : previous;
  const observations = same ? (state.observations ?? 0) + 1 : 1;
  const activity = candidate === 'stationary' && mode === 'resting' ? candidate
    : candidate !== 'stationary' && observations >= 3 && fix.timestamp - candidateSince >= 4_000 ? candidate : state.activity;
  // Després de confirmar moviment deixem l'ancoratge antic perquè la parada següent pugui començar al lloc nou.
  return { mode, last: fix, quietSince, quietAnchor: still || observations < 3 ? quietAnchor : undefined,
    fastSince, slowSince, activity, candidate, candidateSince, candidateOrigin, observations };
}

export function confirmsDeparture(motion: MotionState, fix: Fix) {
  const origin = motion.candidateOrigin;
  // La velocitat del sensor, tota sola, no demostra que l'usuari hagi sortit ni justifica un viatge buit.
  return !!motion.candidate && motion.candidate !== 'stationary' && !!origin && motion.last?.timestamp === fix.timestamp &&
    (motion.observations ?? 0) >= 2 && motion.candidateSince !== undefined && fix.timestamp - motion.candidateSince >= 4_000 &&
    distanceMeters(origin, fix) >= Math.max(6, Math.hypot(origin.accuracy ?? 0, fix.accuracy ?? 0));
}

export function nativeCadence(profile: TrackingProfile, power: GpsPower, motion: Motion) {
  // El ritme sol·licitat queda sota el límit admès entre dues mostres de permanència (27 s).
  if (motion === 'resting') {
    const interval = power === 'high' ? 12_000 : power === 'saving' ? 20_000 : 16_000;
    return { distanceInterval: 0, timeInterval: interval,
      ...(profile === 'foreground' ? {} : { deferredUpdatesDistance: 0, deferredUpdatesInterval: interval }) };
  }
  if (motion === 'fast') return power === 'saving' ? { distanceInterval: 8, timeInterval: 1_700 } : fastCadence;
  if (power === 'high') return { distanceInterval: 0, timeInterval: 1_500 };
  if (power === 'saving') return { distanceInterval: 0, timeInterval: 4_500, deferredUpdatesDistance: 0, deferredUpdatesInterval: 10_000 };
  // Mantenim punts en repòs per acreditar visites. El sistema decideix el ritme real.
  return profile === 'battery' ? { ...trackingCadence.battery, distanceInterval: 0 } : trackingCadence[profile];
}
