// La postal es crea amb la cartografia local. Cada mode rep només les dades que ha triat la persona.
import { StaticMapImageManager } from '@maplibre/maplibre-react-native';
import { shareAtlasStyle } from '../maps/exportStyle';
import { journeyGeometry } from '../maps/journeyGeometry';
import { atlasTerritoryBounds, territoryOutline } from '../maps/unlockGeometry';
import type { RoutePoint } from '../types/exploration';
import { wrapLongitude } from '../utils/geo';
import { shareExport } from './shareExports';

type Snapshot = { center: [number, number]; zoom: number; bearing?: number; landscape?: boolean };

export async function shareAtlasImage(style: ReturnType<typeof shareAtlasStyle>, { landscape = false, ...view }: Snapshot, title: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const uri = await Promise.race([
      StaticMapImageManager.createImage({ mapStyle: style, ...view, width: 1000, height: landscape ? 700 : 980,
        output: 'base64', logo: false }),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Map snapshot timed out.')), 20_000); }),
    ]);
    await shareExport('atlas.png', uri.replace(/^data:image\/png;base64,/, ''), 'image/png', title, 'base64');
  } finally { clearTimeout(timeout); }
}

export async function shareTerritoryImage(id: string, longitude: number, title: string) {
  const [shape, bounds] = await Promise.all([territoryOutline(id), atlasTerritoryBounds(id, longitude)]);
  if (!shape?.length || !bounds) throw new Error('Territory geometry unavailable.');
  const [west, south, east, north] = bounds;
  const latitude = (south + north) / 2;
  const span = Math.max(east - west, (north - south) / Math.max(0.15, Math.cos(latitude * Math.PI / 180)), 0.005);
  await shareAtlasImage(shareAtlasStyle({ territory: shape }), {
    center: [wrapLongitude((west + east) / 2), latitude], zoom: Math.max(0, Math.min(15, Math.log2(350 / span))),
  }, title);
}

export function shareExpeditionImage(points: RoutePoint[], title: string) {
  const route = journeyGeometry(points);
  return shareAtlasImage(shareAtlasStyle({ route: route.geometry }), { ...route.view, landscape: true }, title);
}
