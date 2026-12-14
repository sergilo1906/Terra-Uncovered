// Les preferències es divideixen en blocs perquè cada acció es pugui trobar sense conèixer el motor.
import Constants from 'expo-constants';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, BackHandler, Linking, StyleSheet, Switch, Text, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { EntryRow } from '../components/Editorial';
import { SectionHeader } from '../components/v2/Primitives';
import { useDesignTheme } from '../design/ThemeContext';
import { useFieldFeedback } from '../components/FieldFeedback';
import { FieldIcon, type FieldIconName } from '../components/FieldIcon';
import { dimensions, palette, space, typography } from '../components/theme';
import { Action, openLocationSettings, Page, Panel } from '../components/ui';
import { getPreference, savePreference } from '../database/preferences';
import type { SimulationScenario } from '../development/simulationRoute';
import { experience } from '../i18n/experience';
import { gpsWords } from '../i18n/gps';
import { landmarkWords } from '../i18n/landmarks';
import { offlineWords } from '../i18n/offline';
import type { LanguagePreference, StringKey } from '../i18n/strings';
import { unlockWords } from '../i18n/unlocks';
import { atlasCredits } from '../maps/atlasStyle';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { GpsPower } from '../types/exploration';
import { routeCountry, routeText } from '../utils/routeParams';
import { BackupSettings } from './BackupSettings';
import { BetaDiagnostics } from './BetaDiagnostics';
import { betaMetricsAvailable } from '../services/betaMetrics';
import { GeographySettings } from './GeographySettings';
import { OfflineMapSettings } from './OfflineMapSettings';
import { StorageSettings } from './StorageSettings';
import { TrackingDiagnostics } from './TrackingDiagnostics';

const languages: [LanguagePreference, StringKey][] = [['system', 'deviceLanguage'], ['es', 'spanish'], ['en', 'english']];
const profiles: GpsPower[] = ['balanced', 'high', 'saving'];
const sections = ['exploration', 'map', 'offlineMaps', 'catalogs', 'backups', 'storage', 'privacy', 'preferences', 'information'] as const;
const personalSections = ['offlineMaps', 'catalogs', 'backups', 'storage'];
type Section = typeof sections[number];
const icons: Record<Section, FieldIconName> = {
  exploration: 'gps', map: 'map', catalogs: 'globe', offlineMaps: 'map', backups: 'shield', storage: 'journal',
  privacy: 'shield', preferences: 'profile', information: 'journal',
};

function isSection(value?: string): value is Section {
  return sections.some((item) => item === value);
}

export function SettingsScreen() {
  const { lang, scope } = useAtlasSession();
  const { colors } = useDesignTheme();
  const router = useRouter();
  const { section, gps: openGps, country, area } = useLocalSearchParams<{ section?: string; gps?: string; country?: string; area?: string }>();
  const initialCountry = routeCountry(country);
  const requested = openGps === '1' ? 'exploration'
    : isSection(section) && (scope === 'real' || !personalSections.includes(section)) ? section : undefined;
  const [selection, setSelection] = useState({ requested, selected: requested });
  const selected = selection.requested === requested ? selection.selected : requested;
  const select = useCallback((value?: Section) => setSelection({ requested, selected: value }), [requested]);
  useFocusEffect(useCallback(() => {
    if (!selected) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { select(undefined); return true; });
    return () => listener.remove();
  }, [selected, select]));
  const words = experience[lang];
  const local = offlineWords[lang];
  const editor = settingsCopy[lang];
  const titles: Record<Section, string> = {
    exploration: editor.exploration, map: words.settingsMap, catalogs: editor.catalogs, privacy: words.privacyData,
    preferences: words.preferences, information: words.information, offlineMaps: local.maps, backups: local.backups, storage: local.storage,
  };
  const summaries = { ...editor.summaries, offlineMaps: local.mapsHint, backups: local.backupsHint, storage: local.storageHint };
  const back = () => {
    if (selected) select(undefined);
    else if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };
  return <Page key={selected ?? 'index'} title={selected ? titles[selected] : words.settings} subtitle={selected ? undefined : words.settingsIntro}
    standalone profile={false} back={back} editorial locationAlerts={selected === 'exploration'}>
    {!selected && [
      { title: editor.exploration, items: ['exploration', 'map', 'offlineMaps', 'catalogs'] },
      { title: words.privacyData, items: ['privacy', 'backups', 'storage'] },
      { title: words.preferences, items: ['preferences', 'information'] },
    ].map(({ title, items }) => <View key={title}>
      <SectionHeader title={title} />
      {items.filter(isSection).filter((value) => scope === 'real' || !personalSections.includes(value)).map((value) =>
        <EntryRow key={value} title={titles[value]} detail={summaries[value]} onPress={() => select(value)}
          icon={<FieldIcon name={icons[value]} size={23} color={colors.interactive} />} />)}
    </View>)}
    {selected === 'exploration' && <TrackingSettings diagnostics={openGps === '1'} />}
    {selected === 'map' && <MapSettings openStorage={() => select('storage')} />}
    {selected === 'offlineMaps' && scope === 'real' && <OfflineMapSettings initialArea={routeText(area, 300)} />}
    {selected === 'storage' && scope === 'real' && <StorageSettings select={select} />}
    {selected === 'backups' && scope === 'real' && <BackupSettings />}
    {selected === 'catalogs' && scope === 'real' && <GeographySettings key={initialCountry} initialCountry={initialCountry} />}
    {selected === 'privacy' && <DataSettings openBackups={() => select('backups')} />}
    {selected === 'preferences' && <DeviceSettings />}
    {selected === 'information' && <InfoSettings />}
  </Page>;
}

function Toggle({ label, value, change, disabled = false }: {
  label: string; value: boolean; change: (enabled: boolean) => void; disabled?: boolean;
}) {
  return <View style={styles.toggle}>
    <Text style={styles.toggleLabel}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={change}
      style={styles.switch} trackColor={{ false: palette.border, true: palette.moss }} />
  </View>;
}

function TrackingSettings({ diagnostics }: { diagnostics: boolean }) {
  const state = useExploration();
  const { t, lang, scope, profile, power, trip, automatic, busy, trackingPaused } = state;
  const gps = gpsWords[lang];
  const unlock = unlockWords[lang];
  const simulated = scope === 'simulation';
  return <>
    {!simulated && <Panel>
      <Toggle label={unlock.automatic} value={automatic} disabled={busy} change={(value) => { void state.changeAutomatic(value); }} />
      <Text style={typography.body}>{unlock.automaticHelp}</Text>
      {(trip || automatic) && <Action compact secondary disabled={busy} label={trackingPaused ? gps.resumeAll : gps.pauseAll}
        onPress={trackingPaused ? state.resumeTrip : state.pauseTrip} />}
      <View style={styles.rule} />
      <Text accessibilityRole="header" style={typography.subheading}>{settingsCopy[lang].accuracy}</Text>
      <AtlasChoices label={settingsCopy[lang].accuracy} selected={power} options={profiles.map((value) => ({ value, label: gps[value] }))}
        disabled={busy} onChange={(value) => { void state.changePower(value); }} />
      <Text style={typography.small}>{gps[`${power}Help`]}</Text>
      <Toggle label={gps.background} value={profile !== 'foreground'} disabled={busy || (!!trip && !trackingPaused)}
        change={(value) => { void state.changeBackground(value); }} />
      {trip && !trackingPaused && <Text style={typography.small}>{t.changeAfterTrip}</Text>}
      <Text style={typography.small}>{t.trackingLimits}</Text>
      <Action label={t.locationPermissions} compact secondary onPress={() => openLocationSettings(false)} />
      <TrackingDiagnostics initiallyOpen={diagnostics} />
    </Panel>}
    {__DEV__ && <SimulationSettings />}
  </>;
}

function MapSettings({ openStorage }: { openStorage: () => void }) {
  const router = useRouter();
  const { t, lang, busy, scope, limitMotion, changeMotion, localAtlasOnly, changeLocalAtlas } = useExploration();
  const words = experience[lang];
  return <>
    <Panel>
      <EntryRow title={words.mapOptions} detail={settingsCopy[lang].summaries.map}
        onPress={() => router.dismissTo({ pathname: '/explore', params: { atlasOptions: String(Date.now()) } })}
        icon={<FieldIcon name="map" color={palette.rust} />} />
      <Toggle label={words.motionPreference} value={limitMotion} disabled={busy} change={(value) => { void changeMotion(value); }} />
      <Toggle label={t.localAtlasOnly} value={localAtlasOnly} disabled={busy} change={(value) => { void changeLocalAtlas(value); }} />
      <Text style={typography.small}>{t.localAtlasDetail}</Text>
    </Panel>
    {scope === 'real' && <Panel><EntryRow title={offlineWords[lang].storage} detail={offlineWords[lang].storageHint}
      icon={<FieldIcon name="journal" color={palette.rust} />} onPress={openStorage} /></Panel>}
  </>;
}

function DataSettings({ openBackups }: { openBackups: () => void }) {
  const { t, lang, scope, busy, trip, resetProgress, erasePersonalData } = useExploration();
  const simulated = scope === 'simulation';
  const reset = simulated ? t.resetSimulation : t.resetProgress;
  function confirm(title: string, message: string, execute: () => void) {
    Alert.alert(title, message, [
      { text: t.cancel, style: 'cancel' }, { text: t.erase, style: 'destructive', onPress: execute },
    ]);
  }
  return <>
    <Panel>
      <Text accessibilityRole="header" style={typography.title}>{t.storedPersonalData}</Text>
      <Text style={typography.body}>{t.storedDataDetail}</Text>
      <Text style={typography.body}>{t.privacy}</Text>
      <Text style={typography.body}>{t.mapPrivacy}</Text>
    </Panel>
    {!simulated && <Panel><EntryRow title={offlineWords[lang].backups} detail={offlineWords[lang].backupsHint}
      onPress={openBackups} icon={<FieldIcon name="shield" color={palette.rust} />} /></Panel>}
    {betaMetricsAvailable && !simulated && <BetaDiagnostics lang={lang} />}
    <Panel>
      <Action label={reset} secondary disabled={busy || !!trip} onPress={() => confirm(reset, t.resetConfirm, () => { void resetProgress(); })} />
      {!simulated && <Action label={t.erasePersonalData} secondary disabled={busy}
        onPress={() => confirm(t.erasePersonalData, t.erasePersonalConfirm, () => { void erasePersonalData(); })} />}
      {trip && <Text style={typography.small}>{t.resetAfterTrip}</Text>}
    </Panel>
  </>;
}

function DeviceSettings() {
  const { t, lang, preference, changeLanguage, units, changeUnits, busy, scope } = useExploration();
  const words = experience[lang];
  const feedback = useFieldFeedback();
  const loadNotices = useCallback(async () => Promise.all([getPreference('territoryNotices'), getPreference('landmarkNotices')]), []);
  const notices = useAtlasQuery('notices', loadNotices);
  const [saveFailed, showSaveFailure] = useState(false);
  async function notice(key: string, enabled: boolean) {
    showSaveFailure(false);
    try { await savePreference(key, String(enabled)); notices.refresh(); }
    catch { showSaveFailure(true); }
  }
  return <>
    <Panel>
      <Text accessibilityRole="header" style={typography.subheading}>{t.language}</Text>
      <AtlasChoices label={t.language} selected={preference} disabled={busy}
        options={languages.map(([value, key]) => ({ value, label: t[key] }))} onChange={(value) => { void changeLanguage(value); }} />
      <Text accessibilityRole="header" style={typography.subheading}>{words.units}</Text>
      <AtlasChoices label={words.units} selected={units} disabled={busy}
        options={[{ value: 'metric', label: words.metric }, { value: 'imperial', label: words.imperial }]}
        onChange={(value) => { void changeUnits(value); }} />
    </Panel>
    <Panel>
      <Toggle label={t.haptics} value={feedback.enabled} disabled={feedback.busy} change={feedback.change} />
      <Text style={typography.body}>{t.hapticsDetail}</Text>
      {scope === 'real' && <>
        <Toggle label={unlockWords[lang].notices} value={notices.data?.[0] === 'true'} disabled={!notices.data}
          change={(value) => { void notice('territoryNotices', value); }} />
        <Toggle label={landmarkWords[lang].notifications} value={notices.data?.[1] === 'true'} disabled={!notices.data}
          change={(value) => { void notice('landmarkNotices', value); }} />
      </>}
      {(feedback.failed || saveFailed || notices.failed) && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
    </Panel>
  </>;
}

function InfoSettings() {
  const { t, lang } = useAtlasSession();
  const router = useRouter();
  const words = settingsCopy[lang];
  return <Panel>
    <Text style={typography.title}>Terra Uncovered</Text>
    {Constants.expoConfig?.version && <Text style={typography.body}>{words.version} {Constants.expoConfig.version}</Text>}
    <Text style={typography.body}>{t.trackingLimits}</Text>
    <Text accessibilityRole="header" style={typography.subheading}>{t.mapLicenses}</Text>
    {atlasCredits.map(({ label, url }) => <EntryRow key={label} title={label}
      onPress={() => { void Linking.openURL(url).catch(() => Alert.alert(t.mapUnavailable)); }} />)}
    {__DEV__ && <Action label={lang === 'es' ? 'Diagnóstico territorial' : 'Territory diagnostics'} secondary
      onPress={() => router.push('/geography-diagnostics')} />}
  </Panel>;
}

function SimulationSettings() {
  const { t, scope, trip, busy, changeSimulation, scenario, changeScenario } = useExploration();
  const simulated = scope === 'simulation';
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- No carreguem les rutes de prova quan no s'utilitzen.
  const labels = simulated && !trip ? (require('../development/simulationRoute') as typeof import('../development/simulationRoute')).scenarioLabels : null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Aquesta pantalla només es munta en desenvolupament.
  const GpsSimulator = simulated && (!trip || !!trip.automatic) ? (require('../development/GpsSimulationControls') as typeof import('../development/GpsSimulationControls')).GpsSimulationControls : null;
  return <>
    <Panel>
      <Toggle label={t.simulation} value={simulated} disabled={busy || !!trip} change={(value) => { void changeSimulation(value); }} />
      <Text style={typography.body}>{t.simulationDetail}</Text>
      {labels && <AtlasChoices label={t.simScenario} selected={scenario} onChange={changeScenario}
        options={(Object.keys(labels) as SimulationScenario[]).map((value) => ({ value, label: t[labels[value]] }))} />}
    </Panel>
    {GpsSimulator && <GpsSimulator />}
  </>;
}

const settingsCopy = {
  es: {
    exploration: 'Exploración', catalogs: 'Catálogos y descargas', accuracy: 'Precisión y batería', version: 'Versión',
    summaries: { exploration: 'GPS, permisos y pausa', map: 'Vistas, filtros y atlas sin conexión', catalogs: 'Paquetes de países y uso de red',
      privacy: 'Copias cifradas y eliminación', preferences: 'Idioma, unidades y avisos', information: 'Versión, fuentes y límites' },
  },
  en: {
    exploration: 'Tracking', catalogs: 'Catalogs and downloads', accuracy: 'Accuracy and battery', version: 'Version',
    summaries: { exploration: 'GPS, permissions and pause', map: 'Views, filters and offline atlas', catalogs: 'Country packs and network use',
      privacy: 'Encrypted backups and deletion', preferences: 'Language, units and notices', information: 'Version, sources and limitations' },
  },
};

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: dimensions.touch },
  toggleLabel: { ...typography.label, flex: 1 },
  switch: { minWidth: dimensions.touch, minHeight: dimensions.touch },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
});
