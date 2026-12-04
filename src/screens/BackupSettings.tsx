// Guia l'exportació, la restauració i l'autorització voluntària de còpies programades.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Text, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { EntryRow } from '../components/Editorial';
import { foundation, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { offlineWords } from '../i18n/offline';
import { backupStatus, configureBackupFrequency, deleteLocalScheduledBackup, refreshBackupStatus, runScheduledBackup,
  shareLastScheduledBackup, showScheduledKey, subscribeBackupStatus, type BackupFrequency } from '../services/backupSchedule';
import { useExploration } from '../services/ExplorationProvider';
import { deleteLocalRecovery, localRecoveryFiles } from '../services/localBackup';
import { formatDate, formatNumber } from '../utils/format';
import { useBackupKeyDialog } from './BackupKeyDialog';

const frequencies: BackupFrequency[] = ['manual', 'weekly', 'monthly'];

export function BackupSettings() {
  const { t, lang, busy, trip, exportBackup, importBackup, restoreRecovery } = useExploration();
  const words = offlineWords[lang];
  const { requestKey, keyDialog } = useBackupKeyDialog();
  const status = useSyncExternalStore(subscribeBackupStatus, backupStatus, backupStatus);
  const [working, setWorking] = useState(false);
  const [error, show] = useState(false);
  const action = useRef(false);
  const previous = localRecoveryFiles();
  const disabled = busy || working || status.working;
  useEffect(() => { void refreshBackupStatus().catch(() => show(true)); }, []);

  function perform(work: () => Promise<unknown>) {
    if (action.current) return;
    action.current = true;
    setWorking(true);
    show(false);
    void work().catch(() => show(true)).finally(() => {
      action.current = false;
      setWorking(false);
    });
  }

  function change(next: BackupFrequency) {
    perform(async () => {
      await configureBackupFrequency(next, requestKey);
      await runScheduledBackup();
    });
  }

  function remove() {
    Alert.alert(words.removeLocal, words.localSchedule, [
      { text: t.cancel, style: 'cancel' },
      { text: t.erase, style: 'destructive', onPress: () => perform(deleteLocalScheduledBackup) },
    ]);
  }

  return <>
    {keyDialog}
    <Panel>
      <Text accessibilityRole="header" style={typography.subheading}>{words.lastBackup}</Text>
      <Text style={typography.body}>{status.last ? formatDate(status.last, lang) : words.never}</Text>
      <Action label={t.exportBackup} icon="shield" disabled={disabled} onPress={() => { void exportBackup(requestKey); }} />
      <Text style={typography.small}>{t.backupDetail}</Text>
      <Action label={t.importBackup} secondary disabled={disabled || !!trip} onPress={() => { void importBackup(requestKey); }} />
      {trip && <Text style={typography.small}>{t.finishBeforeImport}</Text>}
    </Panel>
    <Panel>
      <Text accessibilityRole="header" style={typography.subheading}>{words.schedule}</Text>
      <Text style={typography.body}>{words.localSchedule}</Text>
      <AtlasChoices label={words.schedule} selected={status.frequency} disabled={disabled}
        options={frequencies.map((value) => ({ value, label: words[value] }))} onChange={change} />
      {status.hasKey && <Action label={t.recoveryKey} secondary compact disabled={disabled}
        onPress={() => perform(() => showScheduledKey(requestKey))} />}
      {status.working && <Text accessibilityLiveRegion="polite" style={typography.body}>{t.loadingRecords}</Text>}
      {status.local && <>
        <EntryRow title={words.snapshotTime} end={formatDate(status.local, lang)} />
        <Action label={words.shareLocal} secondary disabled={disabled}
          onPress={() => perform(() => shareLastScheduledBackup(t.exportBackup))} />
        <Action label={words.removeLocal} compact secondary disabled={disabled} onPress={remove} />
      </>}
      {(error || status.failed) && <Text accessibilityRole="alert" style={typography.body}>{words.scheduleError}</Text>}
    </Panel>
    {previous.length > 0 && <Panel>
      <Text accessibilityRole="header" style={typography.subheading}>{words.rollbackKept}</Text>
      {previous.map((file, index) => <View key={file.uri} style={foundation.actions}>
        <Action secondary compact disabled={disabled || !!trip}
          label={`${t.restoreBackup} · ${formatNumber(file.size / 1_048_576, lang, 1)} MiB${previous.length > 1 ? ` · ${index + 1}` : ''}`}
          onPress={() => { void restoreRecovery(file); }} />
        <Action label={words.removeRecovery} secondary compact disabled={disabled} onPress={() => {
          Alert.alert(words.removeRecovery, words.removeRecoveryBody, [
            { text: t.cancel, style: 'cancel' },
            { text: t.erase, style: 'destructive', onPress: () => perform(async () => deleteLocalRecovery(file)) },
          ]);
        }} />
      </View>)}
    </Panel>}
  </>;
}
