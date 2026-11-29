// Carrega i reutilitza les màscares de les tessel·les que veu la càmera.
import { useEffect, useMemo, useRef, useState } from 'react';
import { database } from '../database/database';
import { fogQueryPadding, readCellsForTile, readStrokePages } from '../database/fogCells';
import { strokeKey, type SavedStroke } from '../exploration/territory';
import type { Bounds, Coordinate, ExplorationScope } from '../types/exploration';
import { wrapLongitude } from '../utils/geo';
import { fogPlan } from '../utils/spatialTiles';
import { collection, composeBlockFog, composePhysicalFog, type FogGeometry } from './fog';
import { extendFogTile, type FogTile, hasFogDetail, readFogTiles } from './fogTiles';

export interface FogUpdate {
  revision: number;
  strokes: SavedStroke[];
}

type Reveal = { revision: number; geometry: FogGeometry };
type Snapshot = ReturnType<typeof composePhysicalFog> & { dataset: string; region: string; reveal?: Reveal; failed: boolean };
type CacheEntry = { revision: number; tiles: FogTile[]; cells: number };
// Limitem tant el nombre de regions com el cost de conservar-ne els contorns.
const CACHE_REGIONS = 36;
const CACHE_CELLS = 60_000;
const initial = { ...composePhysicalFog([]), failed: false, region: '' };
const still: FogUpdate = { revision: 0, strokes: [] };

function yieldGeometry() {
  return new Promise<void>((resolve) => requestIdleCallback(() => resolve(), { timeout: 32 }));
}

function touches(bounds: Bounds, footprints: Coordinate[]) {
  const box = fogQueryPadding(bounds);
  const center = (box.west + box.east) / 2;
  return footprints.some((point) => {
    const longitude = center + wrapLongitude(point.longitude - center);
    return point.latitude >= box.south && point.latitude <= box.north && longitude >= box.west && longitude <= box.east;
  });
}

export function useFog(bounds: Bounds, zoom: number, scope: ExplorationScope, epoch: number, live: FogUpdate, before?: number,
  enabled = true, debugBlocks = false) {
  const dataset = `${scope}:${epoch}:${before ?? 'live'}${debugBlocks ? ':blocks' : ''}`;
  const update = before === undefined ? live : still;
  const plannedTiles = useMemo(() => hasFogDetail(zoom) ? fogPlan(bounds, zoom) : [], [bounds, zoom]);
  const planKey = plannedTiles.map(({ key }) => key).join(',');
  // La clau només canvia quan el mapa pregunta per altres tessel·les.
  const [plan, setPlan] = useState({ key: planKey, tiles: plannedTiles });
  if (plan.key !== planKey) setPlan({ key: planKey, tiles: plannedTiles });
  const tiles = plan.tiles;
  const [snapshot, publish] = useState<Snapshot>({ ...initial, dataset });
  const cache = useRef({ dataset, region: '', entries: new Map<string, CacheEntry>(), rendered: -1, visible: [] as FogTile[], failed: false });

  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    if (cache.current.dataset !== dataset) {
      cache.current = { dataset, region: '', entries: new Map<string, CacheEntry>(), rendered: -1, visible: [], failed: false };
    }
    const active = cache.current;
    async function load() {
      const ready: FogTile[] = [];
      const faded: FogGeometry['features'] = [];
      const budget = { splits: 28 };
      const footsteps = update.strokes.map(({ to }) => to);
      const canAnimate = active.rendered >= 0 && active.rendered !== update.revision;
      const recent = new Set(canAnimate ? update.strokes.map(strokeKey) : []);
      for (const tile of tiles) {
        const cacheKey = tile.key;
        const cached = active.entries.get(cacheKey);
        // Si la petjada nova queda lluny de la tessel·la, reutilitzem la geometria existent.
        const unchanged = cached && (cached.revision === update.revision ||
          (cached.revision === update.revision - 1 && footsteps.length > 0 && !touches(tile.bounds, footsteps)));
        const incremental = cached?.revision === update.revision - 1 && footsteps.length > 0;
        let loaded: FogTile[];
        if (unchanged) loaded = cached.tiles;
        else if (incremental) {
          loaded = [];
          for (const item of cached.tiles) {
            if (touches(item.region.bounds, footsteps)) {
              await yieldGeometry();
              if (stale) return;
              loaded.push(extendFogTile(item, update.strokes));
            } else loaded.push(item);
          }
        } else loaded = await readFogTiles(tile, {
          legacy: async (region, limit) => readCellsForTile(await database(scope), region, limit, before),
          async *strokes(region) { yield* readStrokePages(await database(scope), region, before); },
          yieldGeometry,
        }, () => stale, budget, recent, new Map(cached?.tiles.map(({ region, terrain }) => [region.key, terrain])));
        if (stale) return;
        if (!unchanged) faded.push(...loaded.flatMap((item, index) => (item !== cached?.tiles[index] ? item.reveal : [])));
        active.entries.delete(cacheKey);
        const count = loaded.reduce((total, item) => total + item.cost, 0);
        active.entries.set(cacheKey, { revision: update.revision, tiles: loaded, cells: count });
        let cacheSize = [...active.entries.values()].reduce((total, entry) => total + entry.cells, 0);
        while (active.entries.size > 1 && (active.entries.size > CACHE_REGIONS || cacheSize > CACHE_CELLS)) {
          const oldest = active.entries.keys().next().value;
          if (oldest === undefined) break;
          cacheSize -= active.entries.get(oldest)!.cells;
          active.entries.delete(oldest);
        }
        ready.push(...loaded.filter(({ terrain }) => terrain.length > 0));
      }
      if (stale) return;
      const hadSnapshot = active.rendered >= 0;
      active.rendered = update.revision;
      if (hadSnapshot && active.region === plan.key && !active.failed && !faded.length && ready.length === active.visible.length &&
        ready.every((tile, index) => tile === active.visible[index])) return;
      await yieldGeometry();
      if (stale) return;
      const mask = __DEV__ && scope === 'simulation' && debugBlocks ? composeBlockFog(ready) : composePhysicalFog(ready);
      active.region = plan.key;
      active.visible = ready;
      active.failed = false;
      publish((previous) => ({
        dataset, ...mask, failed: false, region: plan.key,
        reveal: faded.length ? { revision: update.revision, geometry: collection(faded) }
          : previous.dataset === dataset && previous.reveal?.revision === update.revision ? previous.reveal : undefined,
      }));
    }
    void load().catch(() => {
      if (!stale) {
        active.failed = true;
        publish((previous) => previous.dataset === dataset
          ? { ...previous, failed: true }
          : { ...initial, dataset, failed: true });
      }
    });
    return () => { stale = true; };
  }, [dataset, tiles, plan.key, scope, update, before, enabled, debugBlocks]);

  const reveal = snapshot.reveal;
  useEffect(() => {
    if (!reveal) return;
    const timer = setTimeout(() => publish((previous) => previous.reveal === reveal ? { ...previous, reveal: undefined } : previous), 1_000);
    return () => clearTimeout(timer);
  }, [reveal]);

  const detailed = hasFogDetail(zoom);
  return useMemo(() => snapshot.dataset === dataset && detailed
    ? { ...snapshot, loaded: snapshot.region === planKey && !snapshot.failed }
    : { ...initial, reveal: undefined, loaded: !detailed }, [snapshot, dataset, detailed, planKey]);
}
