// A distància només indiquem llocs amb progrés. Les carreteres continuen sota la màscara.
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { memo, useCallback, useMemo } from 'react';
import { database } from '../database/database';
import { readOverviewPoints, readOverviewSegments } from '../database/fogCells';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Bounds, ExplorationScope } from '../types/exploration';
import { childTiles, fogPlan } from '../utils/spatialTiles';
import { atlas } from './atlasPalette';
import { hasFogDetail } from './fogTiles';
import { splitCrossing } from './journeyGeometry';

export const ExplorationOverview = memo(function ExplorationOverview({ bounds, zoom, scope, epoch, revision, before, since, active, fallback }: {
  bounds: Bounds; zoom: number; scope: ExplorationScope; epoch: number; revision: number; before?: number; since?: number; active: boolean;
  fallback: boolean;
}) {
  const distant = !hasFogDetail(zoom) || fallback;
  const segmentsVisible = zoom >= 5 && since === undefined;
  const level = Math.min(Math.floor(zoom), 12);
  const keys = useMemo(() => distant ? fogPlan(bounds, level).flatMap(childTiles).map(({ key }) => key).join(',') : '',
    [bounds, level, distant]);
  const load = useCallback(async (): Promise<FeatureCollection<Point | LineString> | undefined> => {
    if (!active || !keys) return;
    const db = await database(scope);
    const tiles = keys.split(',');
    const points = await readOverviewPoints(db, tiles, before, since);
    const features: Feature<Point | LineString>[] = points.map((point) => ({
      type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [point.longitude, point.latitude] },
    }));
    if (segmentsVisible) for (const [x, y, longitude, latitude] of await readOverviewSegments(db, tiles, before)) {
      const a: [number, number] = [x, y], b: [number, number] = [longitude, latitude];
      const crossing = splitCrossing(a, b);
      for (const coordinates of crossing ? [[a, crossing[0]], [crossing[1], b]] : [[a, b]]) {
        features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } });
      }
    }
    return { type: 'FeatureCollection', features };
  }, [active, keys, scope, before, since, segmentsVisible]);
  const { data } = useAtlasQuery(`${scope}:${epoch}:${before}:${since}:${keys}:${segmentsVisible}`, load,
    before === undefined ? revision : undefined, active && !!keys);
  if (!distant || !data?.features.length) return null;
  return <GeoJSONSource id="atlas-physical-overview" data={data}>
    <Layer id="atlas-overview-segments" type="line" minzoom={5} filter={['==', ['geometry-type'], 'LineString']}
      paint={{ 'line-color': atlas.gold, 'line-width': 1.1, 'line-opacity': 0.83 }} />
    <Layer id="atlas-overview-ink" type="circle" filter={['==', ['geometry-type'], 'Point']} paint={{
      'circle-color': atlas.gold, 'circle-stroke-color': atlas.ink, 'circle-stroke-width': 0.75,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 2.4, 8, 3.2, 10.5, 2.1],
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 10.5, 0.53],
    }} />
  </GeoJSONSource>;
});
