// Agrupa l'idioma, el perfil de GPS i els controls de privadesa i còpia.
import { useRouter } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFieldFeedback } from '../components/FieldFeedback';
import { FieldIcon } from '../components/FieldIcon';
import { dimensions, foundation, palette, radius, space, typography } from '../components/theme';
import { Action, openLocationSettings, Page, Panel } from '../components/ui';
import { AtlasChoices } from '../components/AtlasFields';
import type { SimulationScenario } from '../development/simulationRoute';
import type { LanguagePreference, StringKey } from '../i18n/strings';
import { explorationLevel } from '../services/achievements';
import { useExploration } from '../services/ExplorationProvider';
import type { TrackingProfile } from '../types/exploration';
import { formatArea } from '../utils/format';
import { MapCacheSettings } from './MapCacheSettings';
import { GeographySettings } from './GeographySettings';
import { useBackupKeyDialog } from './BackupKeyDialog';

const languages: [LanguagePreference, StringKey][] = [
  ['system', 'deviceLanguage'], ['es', 'spanish'], ['en', 'english'],
];
const profiles: [TrackingProfile, StringKey, StringKey][] = [
  ['foreground', 'profileForeground', 'foregroundProfileDetail'],
  ['background', 'profileBackground', 'backgroundProfileDetail'],
  ['battery', 'profileBattery', 'batteryProfileDetail'],
];

export function SettingsScreen() {
  const { t, lang, stats, preference, changeLanguage, profile, changeProfile, trip, trackingPaused, busy, scope, changeSimulation, pauseTrip, resumeTrip,
    resetProgress, exportBackup, importBackup, erasePersonalData, scenario, changeScenario, localAtlasOnly, changeLocalAtlas } = useExploration();
  const { requestKey, keyDialog } = useBackupKeyDialog();
  const simulated = scope === 'simulation';
  const router = useRouter();
  const feedback = useFieldFeedback();
  const rank = explorationLevel(stats.area);
  const resetLabel = simulated ? t.resetSimulation : t.resetProgress;
  const labels = __DEV__ && simulated && !trip
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- El selector només existeix en desenvolupament.
    ? (require('../development/simulationRoute') as typeof import('../development/simulationRoute')).scenarioLabels : null;
  return (
    <Page title={t.profileSettings} profile={false} standalone back={() => { if (router.canGoBack()) router.back(); else router.replace('/explore'); }}>
      {keyDialog}
      <View style={styles.profile}>
        <View style={styles.profileMedal}><FieldIcon name="profile" size={27} color={palette.gold} /></View>
        <View style={styles.profileCopy}>
          <Text style={typography.metadata}>{t.explorerProfile}</Text>
          <Text style={styles.rankName}>{rank.current[lang]}</Text>
          <Text style={typography.bodyLight}>{formatArea(stats.area, lang)} · {t.area}</Text>
        </View>
      </View>
      <Panel>
        <Text style={typography.eyebrow}>{t.language}</Text>
        {languages.map(([value, label]) => {
          const selected = preference === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }}
              disabled={busy} onPress={() => { void changeLanguage(value); }}
              style={({ pressed }) => [styles.option, selected && styles.selected, pressed && foundation.pressed]}>
              <Text style={styles.optionText}>{t[label]}</Text>
              {selected && <FieldIcon name="check" size={17} color={palette.rust} />}
            </Pressable>
          );
        })}
      </Panel>
      {!simulated && <Panel>
        <Text style={typography.eyebrow}>{t.location}</Text>
        {profiles.map(([value, label, description]) => {
          const selected = profile === value;
          const disabled = busy || (!!trip && !trackingPaused);
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityLabel={t[label]}
              accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => { void changeProfile(value); }}
              style={({ pressed }) => [styles.option, selected && styles.selected, pressed && foundation.pressed]}>
              <View style={styles.profileCopy}>
                <Text style={styles.optionText}>{t[label]}</Text>
                {selected && <Text style={typography.body}>{t[description]}</Text>}
              </View>
              {selected && <FieldIcon name="check" size={17} color={palette.rust} />}
            </Pressable>
          );
        })}
        {trip && !trackingPaused && <Text style={typography.body}>{t.changeAfterTrip}</Text>}
        {profile !== 'foreground' && <Text style={typography.body}>{t.trackingLimits}</Text>}
        <Text style={typography.small}>{t.pauseModeDetail}</Text>
        {trip && <Action compact secondary disabled={trackingPaused && busy} label={trackingPaused ? t.resume : t.pause}
          onPress={trackingPaused ? resumeTrip : pauseTrip} />}
        <Action label={t.locationPermissions} compact secondary onPress={() => openLocationSettings(false)} />
      </Panel>}
      {!simulated && <GeographySettings />}
      {__DEV__ && <Panel>
        <Action label={lang === 'es' ? 'Diagnóstico territorial' : 'Territory diagnostics'} secondary
          onPress={() => router.push('/geography-diagnostics')} />
      </Panel>}
      <Panel>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t.haptics}</Text>
          <Switch accessibilityLabel={t.haptics} value={feedback.enabled} disabled={feedback.busy}
            onValueChange={feedback.change} trackColor={{ false: palette.border, true: palette.moss }} thumbColor={palette.cream} style={styles.switch} />
        </View>
        <Text style={typography.body}>{t.hapticsDetail}</Text>
        {feedback.failed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
      </Panel>
      {__DEV__ && (
        <Panel>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{t.simulation}</Text>
            <Switch accessibilityLabel={t.simulation} value={simulated} disabled={busy || !!trip} style={styles.switch}
              onValueChange={(value) => { void changeSimulation(value); }}
              trackColor={{ false: palette.border, true: palette.moss }} thumbColor={palette.ink} />
          </View>
          <Text style={typography.body}>{t.simulationDetail}</Text>
          {labels && <AtlasChoices label={t.simScenario} selected={scenario} onChange={changeScenario}
            options={(Object.keys(labels) as SimulationScenario[]).map((value) => ({ value, label: t[labels[value]] }))} />}
        </Panel>
      )}
      <Panel>
        <Text style={typography.eyebrow}>{t.data}</Text>
        <Text style={typography.body}>{t.privacy}</Text>
        <Text style={typography.body}>{t.mapData}</Text>
        <Text style={typography.body}>{t.mapPrivacy}</Text>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t.localAtlasOnly}</Text>
          <Switch accessibilityLabel={t.localAtlasOnly} value={localAtlasOnly} disabled={busy}
            onValueChange={(enabled) => { void changeLocalAtlas(enabled); }} style={styles.switch} />
        </View>
        <Text style={typography.body}>{t.localAtlasDetail}</Text>
        <Pressable accessibilityRole="link" onPress={() => {
          void Linking.openURL('https://openfreemap.org/quick_start/#attribution').catch(() => Alert.alert(t.mapUnavailable));
        }}>
          <Text style={styles.link}>{t.mapLicenses}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={typography.eyebrow}>{t.storedPersonalData}</Text>
        <Text style={typography.body}>{t.storedDataDetail}</Text>
        {!simulated && <>
          <Action label={t.exportBackup} secondary disabled={busy} onPress={() => { void exportBackup(requestKey); }} />
          <Text style={typography.body}>{t.backupDetail}</Text>
          <Action label={t.importBackup} secondary disabled={busy || !!trip} onPress={() => { void importBackup(requestKey); }} />
          {!!trip && <Text style={typography.small}>{t.finishBeforeImport}</Text>}
          <Action label={t.erasePersonalData} secondary disabled={busy} onPress={() => {
            Alert.alert(t.erasePersonalData, t.erasePersonalConfirm, [
              { text: t.cancel, style: 'cancel' },
              { text: t.erase, style: 'destructive', onPress: () => { void erasePersonalData(); } },
            ]);
          }} />
        </>}
        <Action label={resetLabel} secondary disabled={busy || !!trip} onPress={() => {
          Alert.alert(resetLabel, t.resetConfirm, [
            { text: t.cancel, style: 'cancel' },
            { text: t.erase, style: 'destructive', onPress: () => { void resetProgress(); } },
          ]);
        }} />
        {trip && <Text style={typography.body}>{t.resetAfterTrip}</Text>}
      </Panel>
      <MapCacheSettings />
    </Page>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.xs },
  profileMedal: { width: 59, height: 59, borderRadius: 30, borderColor: palette.darkBorder, borderWidth: 1,
    backgroundColor: palette.leather, alignItems: 'center', justifyContent: 'center' },
  rankName: { ...typography.title, color: palette.cream },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: dimensions.touch,
    paddingHorizontal: space.md, gap: space.sm, borderRadius: radius.field, borderWidth: 1, borderColor: palette.border },
  selected: { borderColor: palette.gold, backgroundColor: palette.background },
  optionText: { color: palette.ink, fontSize: 15, flex: 1 },
  profileCopy: { flex: 1, gap: 4, paddingVertical: 9 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  switchLabel: { ...typography.subheading, flex: 1 },
  switch: { minHeight: dimensions.touch, minWidth: dimensions.touch },
  link: { color: palette.rust, textDecorationLine: 'underline', paddingVertical: space.md, minHeight: dimensions.touch },
});
