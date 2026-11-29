// Baixa un paquet públic després de la confirmació. Les coordenades no formen part de la petició.
import { fetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';
import { catalogManifest, installPackage, type CatalogKind } from './catalog';

export async function downloadGeographicPack(code: string, address: string, kind: CatalogKind = 'geography') {
  const entry = catalogManifest(kind).packs[code];
  const url = new URL(address);
  if (!entry || url.protocol !== 'https:' || url.username || url.password || Paths.availableDiskSpace < entry.bytes * 2 + 16_777_216) {
    throw new Error('Invalid package, HTTPS URL or free space.');
  }
  const file = new File(Paths.cache, `${kind}-${code}-download.db`);
  const timeout = new AbortController();
  const deadline = setTimeout(() => timeout.abort(), 90_000);
  try {
    const response = await fetch(url.href, { signal: timeout.signal, redirect: 'error' });
    const reported = response.headers.get('content-length');
    if (!response.ok || !response.body || (reported && Number(reported) !== entry.bytes)) throw new Error('Invalid download response.');
    const reader = response.body.getReader();
    if (file.exists) file.delete();
    file.create();
    const handle = file.open();
    try {
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.length;
        if (received > entry.bytes) throw new Error('Package length exceeds manifest.');
        await handle.writeBytes(value);
      }
      if (received !== entry.bytes) throw new Error('Incomplete geographic package.');
    } finally {
      handle.close();
      await reader.cancel().catch(() => undefined);
    }
    await installPackage(code, file, kind);
  } finally {
    clearTimeout(deadline);
    timeout.abort();
    if (file.exists) file.delete();
  }
}
