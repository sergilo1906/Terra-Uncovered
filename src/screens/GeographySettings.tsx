// Permet instal·lar geometria pública sense compartir el recorregut de l'usuari.
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useState } from 'react';
import { Alert, Linking, Text, TextInput } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { pendingCatalogs, replayCountry } from '../database/territoryQueue';
import { pendingLandmarkCatalogs, replayLandmarkCountry } from '../database/landmarkVisits';
import { processUnlocks } from '../database/unlocks';
import { catalogManifest, geographyManifest, installPackage, packageStatus, type CatalogKind } from '../geography/catalog';
import { downloadGeographicPack } from '../geography/download';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';

const copy = {
  es: { title: 'Catálogos territoriales', description: 'La identificación se hace en el teléfono. Irlanda y España incluyen datos detallados.',
    missing: 'Falta instalar el detalle de', code: 'Código del país', url: 'Enlace HTTPS al archivo del catálogo',
    choose: 'Instalar desde Archivos', download: 'Descargar catálogo', confirm: 'Se descargará un archivo público de',
    network: 'La red elegida puede consumir datos móviles.', loading: 'Instalando y revisando las posiciones pendientes…',
    ready: 'Detalle disponible en el teléfono.', failed: 'No se pudo instalar el catálogo. Comprueba la conexión, el espacio y la versión del archivo.',
    unknown: 'Introduce un código de país con catálogo, por ejemplo USA.', replay: 'Revisar posiciones pendientes',
    replayFailed: 'El catálogo está instalado. La revisión de posiciones se puede volver a intentar.', sources: 'Fuentes y licencias',
    included: 'Incluido', installed: 'Instalado', available: 'Disponible para instalar', unavailable: 'Sin catálogo detallado' },
  en: { title: 'Territory catalogs', description: 'Location matching runs on your phone. Ireland and Spain include detailed data.',
    missing: 'Detailed data needed for', code: 'Country code', url: 'HTTPS link to the catalog file',
    choose: 'Install from Files', download: 'Download catalog', confirm: 'This public file will use',
    network: 'Your current network may use mobile data.', loading: 'Installing and reviewing pending positions…',
    ready: 'Detailed data is available on this phone.', failed: 'The catalog could not be installed. Check your connection, disk space and file version.',
    unknown: 'Enter a country with a catalog, such as USA.', replay: 'Review pending positions',
    replayFailed: 'The catalog is installed. You can try reviewing pending positions again.', sources: 'Sources and licenses',
    included: 'Bundled', installed: 'Installed', available: 'Available to install', unavailable: 'Detailed catalog unavailable' },
};

export function GeographySettings() {
  const { lang, t, fogEpoch } = useExploration();
  const words = copy[lang];
  const [input, setInput] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, show] = useState('');
  const [showSources, setShowSources] = useState(false);
  const [kind, setKind] = useState<CatalogKind>('geography');
  const read = useCallback(() => kind === 'landmarks' ? pendingLandmarkCatalogs() : pendingCatalogs(), [kind]);
  const pending = useAtlasQuery(`${kind}:${fogEpoch}`, read);
  const code = input.trim().toUpperCase() || pending.data?.[0]?.country || '';
  const country = geographyManifest.countries.find((country) => country.id === `country:${code}`);
  const status = country ? packageStatus(code, kind) : null;
  const manifest = catalogManifest(kind);
  const bytes = manifest.packs[code]?.bytes;
  const size = bytes ? `${(bytes / 1_048_576).toFixed(1)} MiB` : '';
  const sources = [...new Map(Object.values(manifest.sources).map((entry) =>
    [`${entry.publisher}:${entry.licenseUrl}`, entry])).values()];

  async function run(install?: () => Promise<boolean>) {
    setBusy(true);
    show('');
    try {
      if (install && !(await install())) return;
      try {
        await (kind === 'landmarks' ? replayLandmarkCountry(code) : replayCountry(code));
        await processUnlocks('real', true, code);
        show(words.ready);
      } catch { show(words.replayFailed); }
      void pending.refresh();
    } catch { show(words.failed); }
    finally { setBusy(false); }
  }

  function confirmDownload() {
    Alert.alert(words.download, `${words.confirm} ${size}. ${words.network}`, [
      { text: t.cancel, style: 'cancel' },
      { text: t.continue, onPress: () => { void run(async () => { await downloadGeographicPack(code, url.trim(), kind); return true; }); } },
    ]);
  }

  const localFile = async () => {
    const selected = await getDocumentAsync({ copyToCacheDirectory: false, type: '*/*', multiple: false });
    if (selected.canceled) return false;
    await installPackage(code, new File(selected.assets[0].uri), kind);
    return true;
  };

  return <Panel>
    <Text style={typography.eyebrow}>{words.title}</Text>
    <Text style={typography.body}>{words.description}</Text>
    <Action label={kind === 'geography' ? (lang === 'es' ? 'Cambiar a lugares y capitales' : 'Switch to landmarks and capitals')
      : (lang === 'es' ? 'Cambiar a fronteras y zonas' : 'Switch to boundaries and zones')}
    secondary compact disabled={busy} onPress={() => { setKind(kind === 'geography' ? 'landmarks' : 'geography'); setUrl(''); show(''); }} />
    {pending.data?.map(({ country: key, points }) => <Text key={key} style={typography.small}>
      {words.missing} {key} · {points}</Text>)}
    <TextInput accessibilityLabel={words.code} placeholder={words.code} placeholderTextColor={palette.muted}
      style={atlasFields.input} editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={12}
      value={input} onChangeText={(text) => { setInput(text); show(''); }} />
    <Text style={typography.small}>{country
      ? `${country.name} · ${status === 'bundled' ? words.included : status === 'installed' ? words.installed
        : status === 'available' ? `${words.available} · ${size}` : words.unavailable}`
      : words.unknown}</Text>
    {status === 'available' && <>
      <Action label={words.choose} secondary disabled={busy} onPress={() => { void run(localFile); }} />
      <TextInput accessibilityLabel={words.url} placeholder={words.url} placeholderTextColor={palette.muted}
        style={atlasFields.input} editable={!busy} autoCapitalize="none" autoCorrect={false} keyboardType="url"
        value={url} maxLength={500} onChangeText={setUrl} />
      <Action label={words.download} secondary disabled={busy || !url.trim().startsWith('https://')} onPress={confirmDownload} />
    </>}
    {(status === 'installed' || status === 'bundled') && <Action label={words.replay} secondary disabled={busy}
      onPress={() => { void run(); }} />}
    {!!(notice || busy) && <Text accessibilityLiveRegion="polite" style={typography.body}>{busy ? words.loading : notice}</Text>}
    <Action label={words.sources} secondary compact onPress={() => setShowSources(!showSources)} />
    {showSources && kind === 'geography' && <Text accessibilityRole="link" style={typography.small}
      onPress={() => { void Linking.openURL('https://www.geoboundaries.org/').catch(() => undefined); }}>geoBoundaries</Text>}
    {showSources && sources.map(({ publisher, license, licenseUrl }) =>
      <Text key={`${publisher}:${licenseUrl}`} accessibilityRole="link" style={typography.small}
        onPress={() => { void Linking.openURL(licenseUrl).catch(() => undefined); }}>{publisher} · {license}</Text>)}
  </Panel>;
}
