// Una visita nova pot aparèixer com un segell discret mentre l'atles és obert.
import { useCallback, useEffect, useRef, useState } from 'react';
import { recentLandmarkEvents } from '../database/landmarkVisits';
import { getPreference } from '../database/preferences';
import { useLandmarkRevision } from '../landmarks/useLandmarkRevision';
import { useAtlasQuery } from '../services/useAtlasQuery';

type Notice = Awaited<ReturnType<typeof recentLandmarkEvents>>[number];

export function useMapNotices(active: boolean, epoch: number) {
  const [place, showPlace] = useState<Notice>();
  const seen = useRef<Set<string> | undefined>(undefined);
  const revision = useLandmarkRevision();
  const load = useCallback(async () => active
    ? Promise.all([getPreference('territoryNotices'), getPreference('landmarkNotices')]) : undefined, [active]);
  const key = `${active}:${epoch}`;
  const preferences = useAtlasQuery(key, load).data;
  const enabled = active && preferences?.[1] === 'true';
  const loadVisits = useCallback(() => enabled ? recentLandmarkEvents('real') : Promise.resolve(undefined), [enabled]);
  const events = useAtlasQuery(key, loadVisits, revision).data;
  useEffect(() => {
    if (!enabled) { seen.current = undefined; return; }
    if (!events) return;
    const previous = seen.current;
    seen.current = new Set(events.map(({ place }) => place));
    if (!previous) return;
    const recent = events.find((event) => !previous.has(event.place) && Date.now() - event.discovered_at < 30_000);
    if (recent) showPlace(recent);
  }, [enabled, events]);
  useEffect(() => {
    if (!place) return;
    const timer = setTimeout(() => showPlace(undefined), 6_000);
    return () => clearTimeout(timer);
  }, [place]);
  return { place: enabled ? place : undefined, territory: active && preferences?.[0] === 'true' };
}
