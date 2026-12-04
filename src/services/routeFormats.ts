// Serialitza el recorregut per blocs i manté els talls de senyal entre blocs.
import { splitCrossing } from '../maps/journeyGeometry';
import type { RoutePoint } from '../types/exploration';

export type RouteFormat = 'gpx' | 'geojson';
type Coordinates = [number, number];
const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xmlText = (text: string) => text.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/[&<>"']/g, (character) => escapes[character]);

function assertPoint(point: RoutePoint) {
  if (!Number.isFinite(point.latitude) || Math.abs(point.latitude) > 90 ||
    !Number.isFinite(point.longitude) || Math.abs(point.longitude) > 180 ||
    !Number.isSafeInteger(point.timestamp) || Math.abs(point.timestamp) > 8.64e15 ||
    !Number.isSafeInteger(point.segment) || point.segment < 0) {
    throw new Error('Invalid route point.');
  }
}

// El camp decimal de GPX no admet la notació científica de JavaScript.
function decimal(value: number) {
  const [digits, exponent] = Math.abs(value).toString().split('e-');
  if (!exponent) return String(value);
  return `${value < 0 ? '-' : ''}0.${'0'.repeat(Number(exponent) - 1)}${digits.replace('.', '')}`;
}

function gpxWriter(title: string) {
  let segment: number | undefined;
  return {
    header: '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<gpx version="1.1" creator="Terra Uncovered" xmlns="http://www.topografix.com/GPX/1/1">\n' +
      `<trk><name>${xmlText(title)}</name>\n`,
    point(point: RoutePoint) {
      assertPoint(point);
      const time = new Date(point.timestamp).toISOString();
      if (time.length !== 24 || time.startsWith('0000')) throw new Error('Invalid route point.');
      const boundary = segment === point.segment ? '' : segment === undefined ? '<trkseg>' : '</trkseg>\n<trkseg>';
      segment = point.segment;
      // +180 i -180 són el mateix meridià. El límit superior de GPX és exclusiu.
      const longitude = point.longitude === 180 ? -180 : point.longitude;
      return `${boundary}<trkpt lat="${decimal(point.latitude)}" lon="${decimal(longitude)}"><time>${time}</time></trkpt>`;
    },
    footer: () => `${segment === undefined ? '' : '</trkseg>\n'}</trk></gpx>`,
  };
}

function geoJsonWriter(title: string) {
  const feature = `{"type":"Feature","properties":{"name":${JSON.stringify(title)}},"geometry":`;
  let separator = '';
  let segment: number | undefined;
  let last: Coordinates | undefined;
  let lineOpen = false;

  function closeFeature() {
    if (!last) return '';
    const tail = lineOpen ? ']}}' : `${separator}${feature}{"type":"Point","coordinates":${JSON.stringify(last)}}}`;
    separator = ',';
    lineOpen = false;
    return tail;
  }

  function appendPosition(next: Coordinates) {
    if (lineOpen) return ',' + JSON.stringify(next);
    lineOpen = true;
    return `${separator}${feature}{"type":"LineString","coordinates":[${JSON.stringify(last)},${JSON.stringify(next)}`;
  }

  return {
    header: '{"type":"FeatureCollection","features":[',
    point(point: RoutePoint) {
      assertPoint(point);
      // Normalitzem només l'extrem del meridià i conservem la precisió dels punts GPS.
      const next: Coordinates = [point.longitude === 180 ? -180 : point.longitude, point.latitude];
      let output = '';
      if (last && segment === point.segment) {
        const crossing = splitCrossing(last, next);
        if (crossing) {
          output = appendPosition(crossing[0]) + closeFeature();
          last = crossing[1];
        }
        output += appendPosition(next);
      } else {
        output = closeFeature();
      }
      last = next;
      segment = point.segment;
      return output;
    },
    footer: () => closeFeature() + ']}',
  };
}

export function createRouteWriter(title: string, format: RouteFormat) {
  return format === 'gpx' ? gpxWriter(title) : geoJsonWriter(title);
}

export function formatRoute(points: RoutePoint[], title: string, format: RouteFormat) {
  const writer = createRouteWriter(title, format);
  return writer.header + points.map(writer.point).join('') + writer.footer();
}
