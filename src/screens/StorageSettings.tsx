// Mostra les mides mesurades i enllaça amb les accions que només afecten recursos reinstal·lables.
import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Text } from 'react-native';
import { EntryRow, Ledger, ReadState } from '../components/Editorial';
import { typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { offlineWords } from '../i18n/offline';
import { useAtlasSession } from '../services/ExplorationProvider';
import { cleanWorkingFiles, storageReport } from '../services/storageReport';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatNumber } from '../utils/format';
import { MapCacheSettings } from './MapCacheSettings';

export function StorageSettings({ select }: { select: (section: 'catalogs' | 'offlineMaps' | 'backups') => void }) {
  const { lang, t, appActive } = useAtlasSession();
  const focused = useIsFocused();
  const words = offlineWords[lang];
  const measurement = useAtlasQuery('storage', storageReport, undefined, focused && appActive);
  const cleaning = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, showError] = useState(false);
  const report = measurement.data;
  const size = (bytes: number) => `${formatNumber(bytes / 1_048_576, lang, 2)} MiB`;

  function clean() {
    Alert.alert(words.clearTemporary, words.cleanConfirm, [
      { text: t.cancel, style: 'cancel' }, { text: t.continue, onPress: () => {
        if (cleaning.current) return;
        cleaning.current = true;
        setBusy(true);
        showError(false);
        void cleanWorkingFiles().then(measurement.refresh).catch(() => showError(true)).finally(() => {
          cleaning.current = false;
          setBusy(false);
        });
      } },
    ]);
  }

  return <>
    <Panel>
      {report ? <>
        <Ledger items={[{ label: words.total, value: size(report.total) }, { label: words.available, value: size(report.free) }]} />
        <Text style={typography.small}>{words.transient}</Text>
        <EntryRow title={words.personal} end={size(report.personal)} />
        <EntryRow title={words.photos} detail={words.includedPhotos} end={size(report.photos)} />
        <EntryRow title={words.included} end={size(report.catalogs.embedded)} />
        <EntryRow title={words.installed} end={size(report.catalogs.downloaded)} onPress={() => select('catalogs')} />
        <EntryRow title={words.downloaded} end={size(report.maps.downloaded)} onPress={() => select('offlineMaps')} />
        {report.maps.temporary > 0 && <EntryRow title={words.partialMaps} end={size(report.maps.temporary)} onPress={() => select('offlineMaps')} />}
        <EntryRow title={words.backups} end={size(report.backups)} onPress={() => select('backups')} />
        <EntryRow title={words.cache} end={report.cache !== undefined ? size(report.cache) : t.cacheUnavailable} />
        <EntryRow title={words.temporary} end={size(report.disposable)} />
      </> : <ReadState loading={t.loadingRecords} failed={measurement.failed ? t.databaseError : undefined}
        retry={{ label: t.retry, onPress: measurement.refresh }} dark={false} />}
      <Action label={words.refresh} secondary compact disabled={busy || measurement.loading} onPress={measurement.refresh} />
      <Action label={words.clearTemporary} secondary compact disabled={busy} onPress={clean} />
      {error && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
    </Panel>
    <MapCacheSettings refresh={measurement.refresh} />
  </>;
}
