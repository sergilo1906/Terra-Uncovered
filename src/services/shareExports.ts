// Desa els fitxers de compartició en memòria cau i obre el full natiu quan l'usuari ho tria.
import { randomUUID } from 'expo-crypto';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { strToU8 } from 'fflate';
import { readTripRoutePages } from '../database/atlasRepository';
import type { ExplorationScope } from '../types/exploration';
import { createRouteWriter, type RouteFormat } from './routeFormats';

const staging = new Directory(Paths.cache, 'terra-share');
const betaFilename = 'Terra-Uncovered-beta.json';
type ShareName = 'atlas.png' | 'beta.json' | `ruta.${RouteFormat}`;
let pendingShare = false;
let currentFile: File | undefined;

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
    if (old instanceof File && old.uri !== currentFile?.uri &&
      (!old.modificationTime || Date.now() - old.modificationTime > 24 * 60 * 60 * 1_000)) old.delete();
  }
}

async function shareFile(name: ShareName, mimeType: string, dialogTitle: string, write: (file: File) => Promise<void>) {
  if (pendingShare) return;
  pendingShare = true;
  const UTI = mimeType === 'image/png' ? 'public.png' : name.endsWith('.gpx') ? 'public.xml' : 'public.json';
  try {
    if (!(await isAvailableAsync())) throw new Error('Sharing is unavailable.');
    staging.create({ idempotent: true, intermediates: true });
    pruneShareExports();
    const file = new File(staging, name === 'beta.json' ? betaFilename : `Terra-Uncovered-${randomUUID()}-${name}`);
    file.create({ overwrite: name === 'beta.json' });
    currentFile = file;
    await write(file);
    await shareAsync(file.uri, { mimeType, UTI, dialogTitle });
  } catch (failure) {
    try { if (currentFile?.exists) currentFile.delete(); } catch { /* Es tornarà a comprovar el fitxer més endavant. */ }
    throw failure;
  } finally {
    currentFile = undefined;
    pendingShare = false;
  }
}

export function shareExport(name: ShareName, contents: string, mimeType: string, dialogTitle: string, encoding?: 'base64') {
  return shareFile(name, mimeType, dialogTitle, (file) => file.write(contents, { encoding }));
}

export function shareRoute(tripId: number, scope: ExplorationScope, title: string, format: RouteFormat, dialogTitle: string) {
  const mimeType = format === 'gpx' ? 'application/gpx+xml' : 'application/geo+json';
  return shareFile(`ruta.${format}`, mimeType, dialogTitle, async (file) => {
    const route = createRouteWriter(title, format);
    const handle = file.open(FileMode.WriteOnly);
    try {
      await handle.writeBytes(strToU8(route.header));
      let hasPoints = false;
      await readTripRoutePages(tripId, scope, async (points) => {
        hasPoints = true;
        await handle.writeBytes(strToU8(points.map(route.point).join('')));
      });
      if (!hasPoints) throw new Error('No route to share.');
      await handle.writeBytes(strToU8(route.footer()));
    } finally { handle.close(); }
  });
}
