// Desa els fitxers de compartició en memòria cau i obre el full natiu quan l'usuari ho tria.
import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import type { RoutePoint } from '../types/exploration';
import { formatRoute, type RouteFormat } from './routeFormats';

const staging = new Directory(Paths.cache, 'terra-share');
const betaFilename = 'Terra-Uncovered-beta.json';

export function clearBetaExport() {
  const file = new File(staging, betaFilename);
  if (file.exists) file.delete();
}

export function clearShareExports() {
  if (staging.exists) staging.delete();
}

export function pruneShareExports() {
  if (!staging.exists) return;
  // El receptor pot llegir el fitxer després que es tanqui el selector de l'Android.
  for (const old of staging.list()) {
    if (old instanceof File && (!old.modificationTime || Date.now() - old.modificationTime > 24 * 60 * 60 * 1_000)) old.delete();
  }
}

export async function shareExport(name: 'atlas.png' | 'beta.json' | `ruta.${RouteFormat}`, contents: string, mimeType: string, dialogTitle: string, encoding?: 'base64') {
  if (!(await isAvailableAsync())) throw new Error('Sharing is unavailable.');
  staging.create({ idempotent: true, intermediates: true });
  pruneShareExports();
  const file = new File(staging, name === 'beta.json' ? betaFilename : `Terra-Uncovered-${Date.now()}-${name}`);
  const UTI = mimeType === 'image/png' ? 'public.png' : name.endsWith('.gpx') ? 'public.xml' : 'public.json';
  try {
    file.create({ overwrite: name === 'beta.json' });
    await file.write(contents, { encoding });
    await shareAsync(file.uri, { mimeType, UTI, dialogTitle });
  } catch (failure) {
    try { if (file.exists) file.delete(); } catch { /* Es tornarà a comprovar el fitxer més endavant. */ }
    throw failure;
  }
}

export function shareRoute(points: RoutePoint[], title: string, format: RouteFormat, dialogTitle: string) {
  return shareExport(`ruta.${format}`, formatRoute(points, title, format),
    format === 'gpx' ? 'application/gpx+xml' : 'application/geo+json', dialogTitle);
}
