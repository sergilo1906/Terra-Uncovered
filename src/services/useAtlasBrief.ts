// L'atles observa el progrés confirmat. Obrir o canviar de pestanya no dona cap premi.
import { useEffect, useRef, useState } from 'react';
import { getPreference } from '../database/preferences';
import { claimCelebration, readDiscoveries, reviewDiscoveries, saveCompletedCollections, trackAtlasOpening, type DiscoveryReview } from '../database/discoveryPresentations';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import { discoveryBrief, wantsCelebration } from './discoveryBrief';
import { completedCollections } from './passportCollections';
import { useAtlasQuery } from './useAtlasQuery';

export function useAtlasBrief(enabled: boolean, active: boolean, focused: boolean, epoch: number, revision: string, traveling: boolean) {
  const places = useLandmarkRevision();
  const awards = useUnlockRevision('real');
  const opened = useRef(false);
  const [busy, setBusy] = useState(false);
  const [pulse, setPulse] = useState<{ epoch: number; id: string }>();
  const { data, failed, loading, refresh } = useAtlasQuery(String(epoch), readDiscoveries,
    `${revision}:${places}:${awards}`, enabled && active && focused);
  const snapshot = enabled ? data : undefined;
  const brief = snapshot && discoveryBrief(snapshot);
  const feature = brief?.featured;
  const generation = snapshot?.generation;
  const epochRef = useRef(epoch);
  const reviewing = useRef(false);
  const checkedCollections = useRef({ generation: '', entries: new Set<string>() });

  useEffect(() => {
    epochRef.current = epoch;
    if (!active) opened.current = false;
    if (!enabled || !active || opened.current) return;
    opened.current = true;
    void trackAtlasOpening().catch(() => undefined);
  }, [enabled, active, epoch]);

  useEffect(() => {
    if (!active || !focused || traveling || !enabled || !generation || !feature || feature.announced) return;
    let current = true;
    void (async () => {
      const [places, territories] = await Promise.all([getPreference('landmarkNotices'), getPreference('territoryNotices')]);
      if (!current || !wantsCelebration(feature, places === 'true', territories === 'true')) return;
      if (await claimCelebration(generation, feature.id) && current) setPulse({ epoch, id: feature.id });
    })().catch(() => undefined);
    return () => { current = false; };
  }, [active, focused, traveling, enabled, generation, feature, epoch]);

  useEffect(() => {
    if (!snapshot || !active || !focused) return;
    if (checkedCollections.current.generation !== snapshot.generation) {
      checkedCollections.current = { generation: snapshot.generation, entries: new Set() };
    }
    const seen = checkedCollections.current.entries;
    const visited = snapshot.entries.filter(({ id, kind }) => (kind === 'country' || kind === 'place') && !seen.has(id));
    if (!visited.length) return;
    for (const { id } of visited) seen.add(id);
    void completedCollections(visited).then((groups) => groups.length ? saveCompletedCollections(snapshot.generation, groups) : false)
      .then((changed) => { if (changed) refresh(); })
      .catch(() => { for (const { id } of visited) seen.delete(id); });
  }, [active, focused, snapshot, refresh]);

  useEffect(() => {
    if (!pulse) return;
    const complete = setTimeout(() => setPulse(undefined), 1_000);
    return () => clearTimeout(complete);
  }, [pulse]);

  async function review(reviewed: DiscoveryReview, discard: boolean) {
    if (reviewing.current) return false;
    reviewing.current = true;
    setBusy(true);
    try {
      await reviewDiscoveries(reviewed, discard);
      if (epochRef.current === epoch) refresh();
      return true;
    } catch { return false; }
    finally { reviewing.current = false; setBusy(false); }
  }

  return { snapshot, brief, busy, review, failed, loading, refresh,
    pulse: pulse?.epoch === epoch && pulse.id === feature?.id ? pulse.id : undefined };
}
