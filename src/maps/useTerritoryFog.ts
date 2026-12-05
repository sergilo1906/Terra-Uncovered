// Prepara la recompensa visible i separa els avisos nous de la cartografia que ja coneixíem.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { difference, type MultiPolygon } from 'polygon-clipping';
import { database } from '../database/database';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds, ExplorationScope } from '../types/exploration';
import { useUnlockRevision } from '../unlock/useUnlockRevision';
import type { FogGeometry } from './fog';
import { loadRewardGeometry, revealTerritories } from './unlockGeometry';

type MapAward = { territory: string; kind: string; name_en: string; name_es: string };
type AwardEvent = { key: string; awards: MapAward[]; previous: string[] };
type RewardView = ReturnType<typeof revealTerritories>;
type RewardSnapshot = { key: string; base: FogGeometry; area: MultiPolygon; view?: RewardView };

export function useTerritoryFog(base: FogGeometry, bounds: Bounds, zoom: number, scope: ExplorationScope, epoch: number,
  active: boolean, enabled: boolean, historical: boolean, before?: number, since?: number) {
  const revision = useUnlockRevision(scope, true);
  const key = `${scope}:${epoch}:${before ?? 'live'}:${since ?? 'ever'}`;
  const query = useCallback(async () => {
    return (await database(scope)).getAllAsync<MapAward>(`SELECT territory,kind,name_en,name_es
      FROM unlock_awards WHERE unlocked_at >= ? AND unlocked_at < ? ORDER BY unlocked_at,territory`,
    since ?? 0, before ?? Number.MAX_SAFE_INTEGER);
  }, [scope, before, since]);
  const { data: awards, failed: awardsFailed, refresh: refreshAwards } = useAtlasQuery(key, query, revision, active);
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

  const { west, east, south, north } = bounds;
  const areaKey = `${key}:${zoom}:${west}:${east}:${south}:${north}:${revision}`;
  const load = useCallback(() => ids.length ? loadRewardGeometry(ids, { west, east, south, north }, zoom) : Promise.resolve([]),
    [west, east, south, north, ids, zoom]);
  const { data: area, failed: areaFailed, refresh: refreshArea } = useAtlasQuery(areaKey, load, undefined, active && enabled);
  const [snapshot, show] = useState<RewardSnapshot>();
  useEffect(() => {
    if (!enabled || !area?.length || !active) return;
    const frame = requestIdleCallback(() => {
      try { show({ key: areaKey, base, area, view: revealTerritories(base, area) }); }
      catch { show({ key: areaKey, base, area }); }
    }, { timeout: 100 });
    return () => cancelIdleCallback(frame);
  }, [areaKey, base, area, enabled, active]);

  const [celebration, flash] = useState<{ event: AwardEvent; area: FogGeometry; view: string; base: FogGeometry }>();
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
      if (tint?.features.length) flash({ event, area: tint, view: areaKey, base });
    })().catch(() => undefined);
    return () => { cancelled = true; };
    // Fixem la vista en el moment de l'avís. Una panoràmica no ha de repetir el premi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, key]);

  // La màscara del premi només és vàlida si correspon a la vista i a les petjades que ara mostrem.
  const current = enabled && !!area?.length && snapshot?.key === areaKey && snapshot.base === base && snapshot.area === area
    ? snapshot : undefined;
  const refresh = useCallback(() => {
    show(undefined);
    if (awardsFailed) refreshAwards();
    else refreshArea();
  }, [awardsFailed, refreshAwards, refreshArea]);
  return {
    ...(current?.view ?? { fog: base, tint: undefined }),
    area: current?.view ? area : undefined, awarded, failed: enabled && (awardsFailed || areaFailed || (!!current && !current.view)),
    refresh,
    event: active && event?.key === key ? event : undefined,
    celebration: enabled && active && event && celebration?.event === event && celebration.view === areaKey &&
      celebration.base === base ? celebration.area : undefined,
  };
}
