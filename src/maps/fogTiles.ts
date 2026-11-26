// Divideix les tessel·les denses abans de convertir les cel·les en polígons de boira.
import { childTiles, type SpatialTile } from '../utils/spatialTiles';
import { fogInRegion, type FogGeometry } from './fog';

export interface FogTile {
  region: SpatialTile;
  cells: string[];
  features: FogGeometry['features'];
}

function mask(region: SpatialTile, cells: string[]): FogTile {
  return { region, cells, features: fogInRegion(region.bounds, cells) };
}

type LoadCells = (tile: SpatialTile, overview: boolean, limit: number) => Promise<{ ids: string[]; overflow: boolean }>;

export async function readFogTiles(
  region: SpatialTile, loadCells: LoadCells, cancelled: () => boolean, budget: { splits: number }, detailed: boolean,
): Promise<FogTile[]> {
  const limit = detailed ? 1_600 : 384;
  const result = await loadCells(region, false, limit);
  if (cancelled()) return [];
  if (!result.overflow) return [mask(region, result.ids)];

  if (detailed && region.z < 16 && budget.splits > 0) {
    budget.splits--;
    const leaves: FogTile[] = [];
    for (const child of childTiles(region)) {
      leaves.push(...await readFogTiles(child, loadCells, cancelled, budget, detailed));
      if (cancelled()) return [];
    }
    return leaves;
  }

  // La vista general mostra una mostra de cel·les descobertes. No obre espais desconeguts.
  const overview = await loadCells(region, true, limit);
  return cancelled() ? [] : [mask(region, overview.ids)];
}

export function hasFogDetail(zoom: number) {
  return zoom >= 13;
}
