// Carrega el territori per tessel·les i en prepara la màscara i la vora.
import { difference, union, type MultiPolygon } from 'polygon-clipping';
import { strokeKey, type SavedStroke } from '../exploration/territory';
import { childTiles, type SpatialTile } from '../utils/spatialTiles';
import { featuresFor, fogInRegion, type FogGeometry } from './fog';
import { discoveredTerrain, snapTerrain, territoryEdges } from './territoryGeometry';

export interface FogTile {
  region: SpatialTile;
  terrain: MultiPolygon;
  fog: FogGeometry['features'];
  edge: ReturnType<typeof territoryEdges>;
  reveal: FogGeometry['features'];
  cost: number;
}

type LoadTerritory = {
  legacy: (tile: SpatialTile, limit: number) => Promise<{ ids: string[]; overflow: boolean }>;
  strokes: (tile: SpatialTile) => AsyncIterable<SavedStroke[]>;
  yieldGeometry?: () => Promise<void>;
};

function mask(region: SpatialTile, terrain: MultiPolygon, reveal: FogTile['reveal'], cost: number): FogTile {
  return { region, terrain, fog: terrain.length ? fogInRegion(region.bounds, terrain) : [],
    edge: territoryEdges(region.bounds, terrain), reveal, cost };
}

// Amb la memòria cau al dia només unim els últims passos amb la geometria ja calculada.
export function extendFogTile(tile: FogTile, strokes: SavedStroke[]): FogTile {
  const addition = snapTerrain(discoveredTerrain(tile.region.bounds, [], strokes));
  if (!addition.length) return tile.reveal.length ? { ...tile, reveal: [] } : tile;
  const previous = tile.terrain;
  const newlyOpen = previous.length ? difference(addition, previous) : addition;
  if (!newlyOpen.length) return tile.reveal.length ? { ...tile, reveal: [] } : tile;
  const terrain = previous.length ? snapTerrain(union(previous, addition)) : addition;
  return mask(tile.region, terrain, featuresFor(newlyOpen), tile.cost + strokes.length * 10);
}

function mergeTerrain(terrain: MultiPolygon, addition: MultiPolygon) {
  if (!terrain.length) return addition;
  return addition.length ? snapTerrain(union(terrain, addition)) : terrain;
}

export async function readFogTiles(region: SpatialTile, load: LoadTerritory, cancelled: () => boolean,
  budget: { splits: number }, recent: Set<string>, previous: Map<string, MultiPolygon>,
): Promise<FogTile[]> {
  const { ids, overflow } = await load.legacy(region, region.z < 14 ? 8_000 : 1_800);
  if (cancelled()) return [];
  if (overflow && region.z < 16 && budget.splits > 0) {
    budget.splits--;
    const tiles: FogTile[] = [];
    for (const child of childTiles(region)) {
      tiles.push(...await readFogTiles(child, load, cancelled, budget, recent, previous));
      if (cancelled()) return [];
    }
    return tiles;
  }

  // Amb el pressupost esgotat mantenim la boira. Una mostra de cel·les faria un mosaic fals.
  const legacy = overflow ? [] : ids;
  if (legacy.length && load.yieldGeometry) await load.yieldGeometry();
  if (cancelled()) return [];
  let terrain = snapTerrain(discoveredTerrain(region.bounds, legacy, []));
  const prior = previous.get(region.key);
  const animated: SavedStroke[] = [];
  let cost = legacy.length;
  for await (const page of load.strokes(region)) {
    if (cancelled()) return [];
    // Les unions d'una ruta llarga treballen per fragments i deixen un torn entre blocs.
    for (let start = 0; start < page.length; start += 64) {
      const strokes = page.slice(start, start + 64);
      if (load.yieldGeometry) await load.yieldGeometry();
      if (cancelled()) return [];
      // Primer formem la màscara anterior. Només les petjades noves es difuminen.
      const earlier = recent.size ? strokes.filter((stroke) => {
        if (!recent.has(strokeKey(stroke))) return true;
        animated.push(stroke);
        return false;
      }) : strokes;
      const addition = discoveredTerrain(region.bounds, [], earlier);
      terrain = mergeTerrain(terrain, addition);
      cost += strokes.length * 10;
    }
  }
  const before = prior ?? terrain;
  if (animated.length) terrain = mergeTerrain(terrain, discoveredTerrain(region.bounds, [], animated));
  const reveal = animated.length ? featuresFor(before.length ? difference(terrain, before) : terrain) : [];
  return [mask(region, terrain, reveal, cost)];
}

export function hasFogDetail(zoom: number) {
  return zoom >= 10.5;
}
