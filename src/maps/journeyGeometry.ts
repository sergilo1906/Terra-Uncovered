// Transforma els punts del diari en línies separades pels talls de senyal i el meridià 180.
import type { Feature, FeatureCollection, Geometry, LineString, Point } from 'geojson';
import type { RoutePoint } from '../types/exploration';
import { MERCATOR_LIMIT, wrapLongitude } from '../utils/geo';

type Position = [number, number];

export function splitCrossing(from: Position, to: Position): [Position, Position] | undefined {
  if (Math.abs(to[0] - from[0]) <= 180) return undefined;
  const direction = to[0] < from[0] ? 1 : -1;
  const edge = 180 * direction;
  const fraction = (edge - from[0]) / (to[0] + 360 * direction - from[0]);
  const latitude = from[1] + (to[1] - from[1]) * fraction;
  return [[edge, latitude], [-edge, latitude]];
}

export function journeyGeometry(points: RoutePoint[], clampLatitude = true) {
  const features: Feature<Geometry>[] = [];
  let section: Position[] = [];
  let last: RoutePoint | undefined;
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  let unwrapped = points[0]?.longitude ?? 0;

  function flush() {
    if (!section.length) return;
    const geometry: Point | LineString = section.length === 1
      ? { type: 'Point', coordinates: section[0] }
      : { type: 'LineString', coordinates: section };
    features.push({ type: 'Feature', properties: {}, geometry });
    section = [];
  }

  for (const point of points) {
    const latitude = clampLatitude ? Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, point.latitude)) : point.latitude;
    const longitude = wrapLongitude(point.longitude);
    if (last) unwrapped += wrapLongitude(point.longitude - last.longitude);
    west = Math.min(west, unwrapped);
    east = Math.max(east, unwrapped);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);

    const next: Position = [longitude, latitude];
    if (point.segment !== last?.segment) flush();
    const crossing = section.length ? splitCrossing(section[section.length - 1], next) : undefined;
    if (crossing) {
      section.push(crossing[0]);
      flush();
      section.push(crossing[1]);
    }
    section.push(next);
    last = point;
  }
  flush();
  const geometry: FeatureCollection = { type: 'FeatureCollection', features };
  const center: Position = points.length ? [wrapLongitude((west + east) / 2), (south + north) / 2] : [0, 0];
  const scale = Math.max(0.085, Math.cos(center[1] * Math.PI / 180));
  const span = Math.max(east - west, (north - south) / scale, 0.0002);
  const zoom = Math.max(0, Math.min(16, Math.log2(126 / span)));
  return { geometry, view: { center, zoom } };
}
