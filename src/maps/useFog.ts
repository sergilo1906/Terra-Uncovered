// Carrega i reutilitza les màscares de les tessel·les que veu la càmera.
import { useEffect, useRef, useState } from 'react';
import { cellToLatLng } from 'h3-js';
import { getFogTileCells } from '../database/explorationRepository';
import type { Bounds, ExplorationScope } from '../types/exploration';
import { wrapLongitude } from '../utils/geo';
import { fogPlan, padForCellOverlap } from '../utils/spatialTiles';
import { collection, fogOutsideRegions, type FogGeometry, initialFog, revealedInRegions } from './fog';
import { type FogTile, hasFogDetail, readFogTiles } from './fogTiles';

export interface FogUpdate {
  revision: number;
  newCells: string[];
}

type Reveal = { revision: number; geometry: FogGeometry };
type Snapshot = { dataset: string; fog: FogGeometry; reveal?: Reveal; failed: boolean };
type CacheEntry = { revision: number; tiles: FogTile[]; cells: number };
const CACHE_REGIONS = 36;
const CACHE_CELLS = 60_000;

function touches(bounds: Bounds, footprints: [number, number][]) {
  const box = padForCellOverlap(bounds);
  const center = (box.west + box.east) / 2;
  return footprints.some(([lat, lng]) => {
    const longitude = center + wrapLongitude(lng - center);
    return lat >= box.south && lat <= box.north && longitude >= box.west && longitude <= box.east;
  });
}

export function useFog(bounds: Bounds, zoom: number, scope: ExplorationScope, epoch: number, update: FogUpdate) {
  const dataset = `${scope}:${epoch}`;
  const plannedTiles = fogPlan(bounds, zoom);
  const planKey = plannedTiles.map(({ key }) => key).join(',');
  // La clau només canvia quan el mapa pregunta per altres tessel·les.
  const [plan, setPlan] = useState({ key: planKey, tiles: plannedTiles });
  if (plan.key !== planKey) setPlan({ key: planKey, tiles: plannedTiles });
  const tiles = plan.tiles;
  const detailed = hasFogDetail(zoom);
  const [snapshot, publish] = useState<Snapshot>({ dataset, fog: initialFog, failed: false });
  const cache = useRef({ dataset, entries: new Map<string, CacheEntry>(), rendered: -1 });

  useEffect(() => {
    let stale = false;
    if (cache.current.dataset !== dataset) {
      cache.current = { dataset, entries: new Map<string, CacheEntry>(), rendered: -1 };
    }
    const active = cache.current;
    async function load() {
      const ready: FogTile[] = [];
      const budget = { splits: 14 };
      // Amb molts descobriments és més barat recalcular la vista que comparar cadascun amb totes les tessel·les.
      const footsteps = update.newCells.length <= 512 ? update.newCells.map((id) => cellToLatLng(id)) : [];
      for (const tile of tiles) {
        const cacheKey = (detailed ? 'detail:' : 'overview:') + tile.key;
        const cached = active.entries.get(cacheKey);
        const unchanged = cached && (cached.revision === update.revision ||
          (cached.revision === update.revision - 1 && footsteps.length > 0 && !touches(tile.bounds, footsteps)));
        const loaded = unchanged ? cached.tiles : await readFogTiles(tile,
          (region, overview, limit) => getFogTileCells(region, scope, overview, limit), () => stale, budget, detailed);
        if (stale) return;
        active.entries.delete(cacheKey);
        const count = loaded.reduce((total, item) => total + item.cells.length, 0);
        active.entries.set(cacheKey, { revision: update.revision, tiles: loaded, cells: count });
        let cacheSize = [...active.entries.values()].reduce((total, entry) => total + entry.cells, 0);
        while (active.entries.size > 1 && (active.entries.size > CACHE_REGIONS || cacheSize > CACHE_CELLS)) {
          const oldest = active.entries.keys().next().value;
          if (oldest === undefined) break;
          cacheSize -= active.entries.get(oldest)!.cells;
          active.entries.delete(oldest);
        }
        ready.push(...loaded.filter(({ cells }) => cells.length > 0));
      }
      if (stale) return;
      const fog = collection([
        ...fogOutsideRegions(ready.map(({ region }) => region.bounds)),
        ...ready.flatMap(({ features }) => features),
      ]);
      const canAnimate = active.rendered >= 0 && active.rendered !== update.revision && update.newCells.length > 0;
      active.rendered = update.revision;
      const newlyDiscovered = new Set(canAnimate ? update.newCells : []);
      const geometry = canAnimate ? revealedInRegions(ready.map(({ region, cells }) => ({
        bounds: region.bounds,
        cells: cells.filter((id) => newlyDiscovered.has(id)),
      }))) : null;
      publish((previous) => ({
        dataset, fog, failed: false,
        reveal: geometry?.features.length ? { revision: update.revision, geometry }
          : previous.dataset === dataset && previous.reveal?.revision === update.revision ? previous.reveal : undefined,
      }));
    }
    void load().catch(() => {
      if (!stale) publish((previous) => previous.dataset === dataset
        ? { ...previous, failed: true }
        : { dataset, fog: initialFog, failed: true });
    });
    return () => { stale = true; };
  }, [dataset, tiles, detailed, scope, update]);

  return snapshot.dataset === dataset ? snapshot : { fog: initialFog, reveal: undefined, failed: false };
}
