// Agrupa l'idioma, el perfil de GPS i els controls de privadesa i còpia.
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import type { LanguagePreference, StringKey } from '../i18n/strings';
import { useExploration } from '../services/ExplorationProvider';
import type { TrackingProfile } from '../types/exploration';

const languages: [LanguagePreference, StringKey][] = [
  ['system', 'deviceLanguage'], ['es', 'spanish'], ['en', 'english'],
];
const profiles: [TrackingProfile, StringKey, StringKey][] = [
  ['foreground', 'profileForeground', 'foregroundProfileDetail'],
  ['background', 'profileBackground', 'backgroundProfileDetail'],
  ['battery', 'profileBattery', 'batteryProfileDetail'],
];

export function SettingsScreen() {
  const { t, preference, changeLanguage, profile, changeProfile, trip, trackingPaused, busy, scope, changeSimulation,
    resetProgress, exportBackup, erasePersonalData } = useExploration();
  const simulated = scope === 'simulation';
  const resetLabel = simulated ? t.resetSimulation : t.resetProgress;
  return (
    <Page title={t.settings}>
      <Panel>
        <Text style={typography.eyebrow}>{t.language}</Text>
        {languages.map(([value, label]) => {
          const selected = preference === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }}
              disabled={busy} onPress={() => { void changeLanguage(value); }}
              style={[styles.option, selected && styles.selected]}>
              <Text style={styles.optionText}>{t[label]}</Text>
              {selected && <Text style={styles.check} accessible={false}>✓</Text>}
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
              style={[styles.option, selected && styles.selected]}>
              <View style={styles.profileCopy}>
                <Text style={styles.optionText}>{t[label]}</Text>
                {selected && <Text style={typography.body}>{t[description]}</Text>}
              </View>
              {selected && <Text style={styles.check} accessible={false}>✓</Text>}
            </Pressable>
          );
        })}
        {trip && !trackingPaused && <Text style={typography.body}>{t.changeAfterTrip}</Text>}
        {profile !== 'foreground' && <Text style={typography.body}>{t.trackingLimits}</Text>}
      </Panel>}
      {__DEV__ && (
        <Panel>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{t.simulation}</Text>
            <Switch accessibilityLabel={t.simulation} value={simulated} disabled={busy || !!trip}
              onValueChange={(value) => { void changeSimulation(value); }}
              trackColor={{ false: palette.border, true: palette.moss }} thumbColor={palette.ink} />
          </View>
          <Text style={typography.body}>{t.simulationDetail}</Text>
        </Panel>
      )}
      <Panel>
        <Text style={typography.eyebrow}>{t.data}</Text>
        <Text style={typography.body}>{t.privacy}</Text>
        <Text style={typography.body}>{t.mapData}</Text>
        <Text style={typography.body}>{t.mapPrivacy}</Text>
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL('https://openfreemap.org/quick_start/#attribution'); }}>
          <Text style={styles.link}>{t.mapLicenses}</Text>
        </Pressable>
        {!simulated && <>
          <Action label={t.exportBackup} secondary disabled={busy} onPress={exportBackup} />
          <Text style={typography.body}>{t.backupDetail}</Text>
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
    </Page>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 12, gap: 8, borderRadius: 10, borderWidth: 1, borderColor: palette.border },
  selected: { borderColor: palette.gold, backgroundColor: palette.background },
  optionText: { color: palette.ink, fontSize: 15, flex: 1 },
  profileCopy: { flex: 1, gap: 4, paddingVertical: 9 },
  check: { color: palette.gold, fontSize: 17 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  switchLabel: { ...typography.subheading, flex: 1 },
  link: { color: palette.rust, textDecorationLine: 'underline', paddingVertical: 10 },
});
