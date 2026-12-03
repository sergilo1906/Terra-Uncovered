// Converteix posicions consecutives dins d'una àrea en temps de visita verificable.
import type { Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';
import type { Approach, LandmarkRow } from './catalog';
import { placeSampling } from './rules';

export interface VisitCandidate {
  session: number;
  first_at: number;
  sample_at: number;
  inside_at: number;
  dwell: number;
  samples: number;
  state: Approach;
  counted: number;
  latitude: number;
  longitude: number;
  accuracy: number;
}

type Rule = Pick<LandmarkRow, 'dwell' | 'elevation' | 'category'>;

function groundEvidence(fix: Fix, previous: VisitCandidate | undefined, rule: Rule) {
  if (fix.accuracy === null || fix.accuracy < 0 || fix.accuracy > placeSampling.maxAccuracy) return false;
  const speed = rule.category === 'city' ? placeSampling.citySpeed : placeSampling.landmarkSpeed;
  if (fix.speed != null && fix.speed > speed) return false;
  if (rule.elevation !== null && fix.altitude != null && fix.altitudeAccuracy != null && fix.altitudeAccuracy > 0 &&
    fix.altitudeAccuracy <= 35 && fix.altitude - rule.elevation - fix.altitudeAccuracy > placeSampling.maxHeightAboveSite) return false;
  if (previous && fix.timestamp - previous.sample_at <= placeSampling.countedGapMs) {
    const movement = distanceMeters(previous, fix) - previous.accuracy - fix.accuracy;
    if (movement > speed * (fix.timestamp - previous.sample_at) / 1000) return false;
  }
  return true;
}

export function nextCandidate(previous: VisitCandidate | undefined, fix: Fix, session: number,
  approach: Approach, rule: Rule): VisitCandidate | undefined {
  if (previous && fix.timestamp <= previous.sample_at) return;
  if (!Number.isSafeInteger(fix.timestamp) || fix.timestamp < 0 || fix.timestamp < session ||
    !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 ||
    !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 ||
    fix.accuracy === null || !Number.isFinite(fix.accuracy) || fix.accuracy > placeSampling.maxAccuracy || fix.accuracy < 0 ||
    !Number.isFinite(rule.dwell) || rule.dwell <= 0) return;
  const evidence = approach === 'inside' && !groundEvidence(fix, previous, rule) ? 'uncertain' : approach;
  if (!previous && evidence !== 'inside') return;
  const sameSession = previous?.session === session;
  const since = previous ? fix.timestamp - previous.inside_at : Infinity;
  const continued = sameSession && previous && previous.state !== 'outside' && since <= placeSampling.toleratedGapMs;
  const last = continued ? previous : undefined;
  const inArea = evidence === 'inside';
  const interval = last && last.state === 'inside' && inArea && since <= placeSampling.countedGapMs ? since : 0;
  const outside = evidence === 'outside';

  return {
    session, state: evidence, sample_at: fix.timestamp,
    first_at: outside ? fix.timestamp : last?.first_at ?? fix.timestamp,
    inside_at: inArea || !last || outside ? fix.timestamp : last.inside_at,
    dwell: outside ? 0 : (last?.dwell ?? 0) + interval,
    samples: outside ? 0 : (last?.samples ?? 0) + Number(inArea),
    // Una pèrdua de senyal llarga no demostra una sortida. El segell continua comptat.
    counted: outside ? 0 : sameSession ? previous?.counted ?? 0 : 0,
    latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy,
  };
}

export function canConfirmVisit(candidate: VisitCandidate, dwellRequired: number, lastVisit?: number) {
  return candidate.state === 'inside' && !candidate.counted && candidate.dwell >= dwellRequired &&
    candidate.samples >= placeSampling.minSamples &&
    (lastVisit === undefined || candidate.sample_at >= lastVisit + placeSampling.repeatMs);
}
