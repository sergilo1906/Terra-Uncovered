// Permet instal·lar geometria pública sense compartir el recorregut de l'usuari.
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Linking, Text, TextInput } from 'react-native';
import { AtlasChoices, atlasFields } from '../components/AtlasFields';
import { EntryRow } from '../components/Editorial';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { pendingCatalogs } from '../database/territoryQueue';
import { pendingLandmarkCatalogs } from '../database/landmarkVisits';
import { localDataFailure } from '../database/failures';
import { catalogManifest, downloadedCatalogs, installPackage, packageStatus, removeDownloadedCatalog, type CatalogKind, worldCountries } from '../geography/catalog';
import { replayInstalledCatalog } from '../geography/automaticCatalogs';
import { catalogAddress } from '../geography/distribution';
import { cancelCatalogTransfer, catalogTransfers, downloadGeographicPack, loadCatalogTransfers, subscribeCatalogTransfers } from '../geography/download';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { experience } from '../i18n/experience';
import { formatNumber } from '../utils/format';

const copy = {
  es: { title: 'Catálogos territoriales', description: 'La identificación se hace en el teléfono. Irlanda y España incluyen datos detallados.',
    missing: 'Falta instalar el detalle de', code: 'Código del país', url: 'Enlace HTTPS al archivo del catálogo',
    choose: 'Instalar desde Archivos', download: 'Descargar catálogo', confirm: 'Se descargará un archivo público de',
    network: 'La red elegida puede consumir datos móviles.', loading: 'Instalando y revisando las posiciones pendientes…',
    ready: 'Detalle disponible en el teléfono.', failed: 'No se pudo instalar el catálogo. Comprueba la conexión, el espacio y la versión del archivo.',
    unknown: 'Introduce un código de país con catálogo, por ejemplo USA.', replay: 'Revisar posiciones pendientes',
    replayFailed: 'El catálogo está instalado. La revisión de posiciones se puede volver a intentar.', sources: 'Fuentes y licencias',
    included: 'Incluido', installed: 'Instalado', available: 'Disponible para instalar', unavailable: 'Sin catálogo detallado',
    chooseCountry: 'Elegir un país', searchCountry: 'Buscar por nombre de país', packages: 'Descargas instaladas',
    manage: 'Descargas pendientes', waiting: 'En espera de conexión', downloading: 'Descargando', checking: 'Verificando',
    cancelled: 'Cancelada', retryDownload: 'Reintentar descarga', remove: 'Eliminar catálogo', removeHint: 'Puedes volver a instalar el catálogo. Tu progreso se conserva.' },
  en: { title: 'Territory catalogs', description: 'Location matching runs on your phone. Ireland and Spain include detailed data.',
    missing: 'Detailed data needed for', code: 'Country code', url: 'HTTPS link to the catalog file',
    choose: 'Install from Files', download: 'Download catalog', confirm: 'This public file will use',
    network: 'Your current network may use mobile data.', loading: 'Installing and reviewing pending positions…',
    ready: 'Detailed data is available on this phone.', failed: 'The catalog could not be installed. Check your connection, disk space and file version.',
    unknown: 'Enter a country with a catalog, such as USA.', replay: 'Review pending positions',
    replayFailed: 'The catalog is installed. You can try reviewing pending positions again.', sources: 'Sources and licenses',
    included: 'Bundled', installed: 'Installed', available: 'Available to install', unavailable: 'Detailed catalog unavailable',
    chooseCountry: 'Choose a country', searchCountry: 'Search by country name', packages: 'Installed downloads',
    manage: 'Pending downloads', waiting: 'Waiting for a connection', downloading: 'Downloading', checking: 'Verifying',
    cancelled: 'Cancelled', retryDownload: 'Retry download', remove: 'Remove catalog', removeHint: 'You can download the catalog again. Your progress stays on the device.' },
};

export function GeographySettings({ initialCountry }: { initialCountry?: string }) {
  const { lang, t, fogEpoch, catalogPolicy, changeCatalogPolicy, localAtlasOnly, refreshCatalogs } = useExploration();
  const transfers = useSyncExternalStore(subscribeCatalogTransfers, catalogTransfers, catalogTransfers);
  const words = copy[lang];
  const [input, setInput] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, show] = useState('');
  useEffect(() => { void loadCatalogTransfers().catch(() => show(words.failed)); }, [words.failed]);
  const [showSources, setShowSources] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [kind, setKind] = useState<CatalogKind>('geography');
  const [selected, choose] = useState(/^[A-Z0-9]{3}$/.test(initialCountry ?? '') ? initialCountry : undefined);
  const [countrySearch, showCountrySearch] = useState(false);
  const [term, setTerm] = useState('');
  const read = useCallback(() => kind === 'landmarks' ? pendingLandmarkCatalogs() : pendingCatalogs(), [kind]);
  const pending = useAtlasQuery(`${kind}:${fogEpoch}`, read);
  const names = useAtlasQuery('world', worldCountries).data ?? [];
  const code = (advanced && input.trim().toUpperCase()) || selected || pending.data?.[0]?.country || '';
  const country = names.find((country) => country.id === `country:${code}`);
  const status = country ? packageStatus(code, kind) : null;
  const manifest = catalogManifest(kind);
  const bytes = manifest.packs[code]?.bytes;
  const knownUrl = manifest.packs[code] && catalogAddress(kind, code, manifest.packs[code].file);
  const size = bytes ? `${formatNumber(bytes / 1_048_576, lang, 1)} MiB` : '';
  const readInstalled = useCallback(async () => downloadedCatalogs(kind), [kind]);
  const installed = useAtlasQuery(`${kind}:${fogEpoch}`, readInstalled).data ?? [];
  const installedBytes = installed.reduce((sum, key) => sum + (manifest.packs[key]?.bytes ?? 0), 0);
  const sources = [...new Map(Object.values(manifest.sources).map((entry) =>
    [`${entry.publisher}:${entry.licenseUrl}`, entry])).values()];

  async function run(install?: () => Promise<boolean>) {
    setBusy(true);
    show('');
    try {
      if (install && !(await install())) return;
      try {
        await replayInstalledCatalog(code, kind, true);
        show(words.ready);
      } catch { show(words.replayFailed); }
      refreshCatalogs();
      pending.refresh();
    } catch (error) { show(localDataFailure(error) === 'storageFull' ? t.storageFull : words.failed); }
    finally { setBusy(false); }
  }

  function confirmDownload(address: string) {
    Alert.alert(words.download, `${words.confirm} ${size}. ${words.network}`, [
      { text: t.cancel, style: 'cancel' },
      { text: t.continue, onPress: () => { void run(async () => { await downloadGeographicPack(code, address, kind); return true; }); } },
    ]);
  }

  const localFile = async () => {
    const selected = await getDocumentAsync({ copyToCacheDirectory: false, type: '*/*', multiple: false });
    if (selected.canceled) return false;
    await installPackage(code, new File(selected.assets[0].uri), kind);
    return true;
  };

  function remove() {
    Alert.alert(words.remove, words.removeHint, [
      { text: t.cancel, style: 'cancel' },
      { text: t.erase, style: 'destructive', onPress: () => {
        void cancelCatalogTransfer(code, kind).then(() => removeDownloadedCatalog(code, kind)).then(() => {
          refreshCatalogs(); pending.refresh();
        }).catch(() => show(words.failed));
      } },
    ]);
  }

  return <Panel>
    <Text style={typography.eyebrow}>{words.title}</Text>
    <Text style={typography.body}>{words.description}</Text>
    <Text style={typography.label}>{experience[lang].catalogSpace} · {formatNumber(installedBytes / 1_048_576, lang, 1)} MiB</Text>
    {installed.length > 0 && <><Text style={typography.label}>{words.packages}</Text>
      {installed.map((key) => <EntryRow key={key} title={names.find((entry) => entry.country === key)?.[lang] ?? key}
        detail={words.installed} onPress={() => { choose(key); setInput(''); }} />)}</>}
    <Text style={typography.small}>{lang === 'es' ? 'Autoriza la descarga de fronteras y lugares al detectar un país. GitHub recibe el país del paquete solicitado.' :
      'Allow catalog downloads when a country is detected. GitHub receives the country of the requested package.'}</Text>
    <AtlasChoices label={lang === 'es' ? 'Descarga automática' : 'Automatic downloads'} selected={catalogPolicy}
      onChange={(value) => { void changeCatalogPolicy(value); }} options={[
        { value: 'off', label: lang === 'es' ? 'Desactivadas' : 'Off' }, { value: 'wifi', label: lang === 'es' ? 'Solo Wi-Fi' : 'Wi-Fi only' },
        { value: 'any', label: lang === 'es' ? 'Wi-Fi y datos móviles' : 'Wi-Fi and mobile data' },
      ]} />
    {transfers.length > 0 && <Text style={typography.label}>{words.manage}</Text>}
    {transfers.map((job) => {
      const address = catalogAddress(job.kind, job.code, catalogManifest(job.kind).packs[job.code]?.file ?? '');
      const title = names.find((entry) => entry.country === job.code)?.[lang] ?? job.code;
      const progress = `${formatNumber(job.received / 1_048_576, lang, 1)} / ${formatNumber(job.total / 1_048_576, lang, 1)} MiB`;
      return <Panel key={`${job.kind}:${job.code}`}>
        <Text style={typography.label}>{title} · {job.kind === 'landmarks' ? experience[lang].places : experience[lang].territories}</Text>
        <Text accessibilityLiveRegion="polite" style={typography.small}>{job.problem === 'storageFull' ? t.storageFull :
          job.state === 'failed' ? words.failed : `${words[job.state]} · ${progress}`}</Text>
        {job.state !== 'cancelled' && job.state !== 'checking' &&
          <Action label={t.cancel} compact secondary onPress={() => { void cancelCatalogTransfer(job.code, job.kind).catch(() => show(words.failed)); }} />}
        {address && !localAtlasOnly && (job.state === 'cancelled' || job.state === 'failed' || job.state === 'waiting') &&
          <Action label={words.retryDownload} compact secondary onPress={() => {
            void downloadGeographicPack(job.code, address, job.kind).then(() => replayInstalledCatalog(job.code, job.kind))
              .then(refreshCatalogs).catch(() => show(words.failed));
          }} />}
      </Panel>;
    })}
    <Action label={kind === 'geography' ? (lang === 'es' ? 'Cambiar a lugares y capitales' : 'Switch to landmarks and capitals')
      : (lang === 'es' ? 'Cambiar a fronteras y zonas' : 'Switch to boundaries and zones')}
    secondary compact disabled={busy} onPress={() => { setKind(kind === 'geography' ? 'landmarks' : 'geography'); setUrl(''); show(''); }} />
    {pending.data?.map(({ country: key, points }) => <EntryRow key={key}
      title={names.find((entry) => entry.country === key)?.[lang] ?? key}
      detail={words.available} end={formatNumber(points, lang)}
      onPress={() => { choose(key); setInput(''); }} />)}
    <Action compact secondary label={words.chooseCountry} disabled={busy} onPress={() => showCountrySearch(!countrySearch)} />
    {countrySearch && <>
      <TextInput accessibilityLabel={words.searchCountry} placeholder={words.searchCountry} placeholderTextColor={palette.muted}
        style={atlasFields.input} value={term} onChangeText={setTerm} maxLength={80} />
      {names.filter((entry) => entry[lang].toLocaleLowerCase().includes(term.toLocaleLowerCase().trim())).slice(0, 8)
        .map((entry) => <EntryRow key={entry.id} title={entry[lang]}
          onPress={() => { choose(entry.country); setInput(''); showCountrySearch(false); setTerm(''); }} />)}
    </>}
    <Action compact secondary label={lang === 'es' ? 'Instalación avanzada' : 'Advanced installation'} onPress={() => setAdvanced(!advanced)} />
    {advanced && <TextInput accessibilityLabel={words.code} placeholder={words.code} placeholderTextColor={palette.muted}
      style={atlasFields.input} editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={12}
      value={input} onChangeText={(text) => { setInput(text); show(''); }} />}
    <Text style={typography.small}>{country
      ? `${country[lang]} · ${status === 'bundled' ? words.included : status === 'installed' ? words.installed
        : status === 'available' ? `${words.available} · ${size}` : words.unavailable}`
      : advanced ? words.unknown : null}</Text>
    {status === 'available' && knownUrl && !localAtlasOnly && <Action label={words.download} secondary disabled={busy}
      onPress={() => confirmDownload(knownUrl)} />}
    {advanced && status === 'available' && <>
      <Action label={words.choose} secondary disabled={busy} onPress={() => { void run(localFile); }} />
      <TextInput accessibilityLabel={words.url} placeholder={words.url} placeholderTextColor={palette.muted}
        style={atlasFields.input} editable={!busy} autoCapitalize="none" autoCorrect={false} keyboardType="url"
        value={url} maxLength={500} onChangeText={setUrl} />
      <Action label={words.download} secondary disabled={busy || localAtlasOnly || !url.trim().startsWith('https://')}
        onPress={() => confirmDownload(url.trim())} />
    </>}
    {(status === 'installed' || status === 'bundled') && <Action label={words.replay} secondary disabled={busy}
      onPress={() => { void run(); }} />}
    {status === 'installed' && <Action label={words.remove} secondary disabled={busy} onPress={remove} />}
    {!!(notice || busy) && <Text accessibilityLiveRegion="polite" style={typography.body}>{busy ? words.loading : notice}</Text>}
    <Action label={words.sources} secondary compact onPress={() => setShowSources(!showSources)} />
    {showSources && kind === 'geography' && <Text accessibilityRole="link" style={typography.small}
      onPress={() => { void Linking.openURL('https://www.geoboundaries.org/').catch(() => undefined); }}>geoBoundaries</Text>}
    {showSources && sources.map(({ publisher, license, licenseUrl }) =>
      <Text key={`${publisher}:${licenseUrl}`} accessibilityRole="link" style={typography.small}
        onPress={() => { void Linking.openURL(licenseUrl).catch(() => undefined); }}>{publisher} · {license}</Text>)}
  </Panel>;
}
