// Limita la memòria cau ambiental de MapLibre i consulta els fitxers que crea el motor natiu.
import { OfflineManager } from '@maplibre/maplibre-react-native';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export const mapCacheLimit = 32 * 1024 * 1024;
let configured: Promise<void> | undefined;

export function configureMapCache() {
  configured ??= OfflineManager.setMaximumAmbientCacheSize(mapCacheLimit).catch((error) => {
    configured = undefined;
    throw error;
  });
  return configured;
}

export async function mapCacheBytes() {
  await configureMapCache();
  const bundle = Constants.expoConfig?.ios?.bundleIdentifier;
  return ['', '-wal', '-shm', '-journal'].reduce((total, suffix) => {
    const file = Platform.OS === 'ios' && bundle
      ? new File(Paths.cache.parentDirectory, 'Application Support', bundle, '.mapbox', `cache.db${suffix}`)
      : new File(Paths.document, `mbgl-offline.db${suffix}`);
    return total + (file.exists ? file.size : 0);
  }, 0);
}

export async function clearMapCache() {
  await OfflineManager.clearAmbientCache();
  return mapCacheBytes();
}
