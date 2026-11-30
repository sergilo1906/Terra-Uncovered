// Prepara la recompensa visible i separa els avisos nous de la cartografia que ja coneixíem.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { difference } from 'polygon-clipping';
import { database } from '../database/database';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds, ExplorationScope } from '../types/exploration';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import type { FogGeometry } from './fog';
import { loadRewardGeometry, revealTerritories } from './unlockGeometry';

type MapAward = { territory: string; kind: string; name_en: string; name_es: string };
type AwardEvent = { key: string; awards: MapAward[]; previous: string[] };
type RewardView = ReturnType<typeof revealTerritories>;

export function useTerritoryFog(base: FogGeometry, bounds: Bounds, zoom: number, scope: ExplorationScope, epoch: number,
  active: boolean, enabled: boolean, historical: boolean, before?: number, since?: number) {
  const revision = useUnlockRevision(scope, true);
  const key = `${scope}:${epoch}:${before ?? 'live'}:${since ?? 'ever'}`;
  const query = useCallback(async () => {
    if (!active) return;
    return (await database(scope)).getAllAsync<MapAward>(`SELECT territory,kind,name_en,name_es
      FROM unlock_awards WHERE unlocked_at >= ? AND unlocked_at < ? ORDER BY unlocked_at,territory`,
    since ?? 0, before ?? Number.MAX_SAFE_INTEGER);
  }, [scope, active, before, since]);
  const { data: awards } = useAtlasQuery(key, query, revision);
  const ids = useMemo(() => awards?.map(({ territory }) => territory) ?? [], [awards]);
  const awarded = useMemo(() => new Set(ids), [ids]);
  const last = useRef<{ key: string; ids: string[] }>(undefined);
  const [event, announce] = useState<AwardEvent>();
  useEffect(() => {
    if (!active) { last.current = undefined; return; }
    if (!awards || historical) return;
    const previous = last.current;
    last.current = { key, ids };
    if (previous?.key !== key) return;
    const known = new Set(previous.ids);
    const added = awards.filter(({ territory }) => !known.has(territory));
    if (added.length) announce({ key, awards: added, previous: previous.ids });
  }, [awards, historical, key, ids, active]);
  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => announce(undefined), 5500);
    return () => clearTimeout(timer);
  }, [event]);

  const load = useCallback(() => enabled && ids.length ? loadRewardGeometry(ids, bounds, zoom) : Promise.resolve([]), [bounds, ids, zoom, enabled]);
  const { data: area, failed } = useAtlasQuery(key, load);
  const [snapshot, show] = useState<{ key: string; view: RewardView }>();
  useEffect(() => {
    if (!enabled || !area?.length || !active) return;
    const frame = requestIdleCallback(() => {
      try { show({ key, view: revealTerritories(base, area) }); }
      catch { show(undefined); }
    }, { timeout: 100 });
    return () => cancelIdleCallback(frame);
  }, [key, base, area, enabled, active]);

  const [celebration, flash] = useState<{ event: AwardEvent; area: FogGeometry }>();
  // Quan tornem de segon pla agrupem els premis. Només animem un desbloqueig nou que ja és dins de la vista.
  useEffect(() => {
    if (!event || event.key !== key || event.awards.length !== 1 || !enabled || !active) return;
    let cancelled = false;
    void (async () => {
      const [newArea, oldArea] = await Promise.all([
        loadRewardGeometry(event.awards.map(({ territory }) => territory), bounds, zoom),
        loadRewardGeometry(event.previous, bounds, zoom),
      ]);
      if (cancelled || !newArea.length) return;
      const added = oldArea.length ? difference(newArea, oldArea) : newArea;
      const tint = revealTerritories(base, added).tint;
      if (tint?.features.length) flash({ event, area: tint });
    })().catch(() => undefined);
    return () => { cancelled = true; };
    // Fixem la vista en el moment de l'avís. Una panoràmica no ha de repetir el premi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, key]);

  const open = enabled && !!area?.length && snapshot?.key === key;
  return {
    ...(open ? snapshot.view : { fog: base, tint: undefined }),
    area: enabled ? area : undefined, awarded, failed,
    event: active && event?.key === key ? event : undefined,
    celebration: active && event && celebration?.event === event ? celebration.area : undefined,
  };
}
