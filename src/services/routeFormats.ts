// Serialitza una ruta local en formats oberts i conserva els talls de senyal del GPS.
import { journeyGeometry } from '../maps/journeyGeometry';
import type { RoutePoint } from '../types/exploration';

export type RouteFormat = 'gpx' | 'geojson';
const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xmlText = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/[&<>"']/g, (character) => escapes[character]);

export function formatRoute(points: RoutePoint[], title: string, format: RouteFormat) {
  if (format === 'geojson') {
    const { geometry } = journeyGeometry(points, false);
    return JSON.stringify({ ...geometry, features: geometry.features.map((feature) =>
      ({ ...feature, properties: { name: title } })) });
  }
  const sections: string[][] = [];
  let previous: number | undefined;
  for (const point of points) {
    if (point.segment !== previous) sections.push([]);
    sections[sections.length - 1].push(`<trkpt lat="${point.latitude}" lon="${point.longitude}"><time>${new Date(point.timestamp).toISOString()}</time></trkpt>`);
    previous = point.segment;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Terra Uncovered" xmlns="http://www.topografix.com/GPX/1/1">
<trk><name>${xmlText(title)}</name>
${sections.map((points) => `<trkseg>${points.join('')}</trkseg>`).join('\n')}
</trk></gpx>`;
}
