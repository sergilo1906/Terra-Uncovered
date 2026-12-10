// El diagnòstic llegeix permisos i bateria només quan la persona consulta els detalls.
import { isLowPowerModeEnabledAsync } from 'expo-battery';
import Constants from 'expo-constants';
import { getNetworkStateAsync } from 'expo-network';
import { useIsFocused } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Platform, Switch, Text, View } from 'react-native';
import { foundation, typography } from '../components/theme';
import { Action, openLocationSettings } from '../components/ui';
import { gpsDiagnostics } from '../database/gpsInbox';
import { gpsWords } from '../i18n/gps';
import type { StringKey } from '../i18n/strings';
import { enableGpsNotices, gpsNoticesEnabled } from '../location/gpsNotices';
import { useTrackingState } from '../location/status';
import { locationDiagnostics } from '../location/tracking';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';

export function TrackingDiagnostics({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const { lang, t, gps, profile, power, trip, automatic, trackingPaused, appActive, retryTracking, busy } = useExploration();
  const words = gpsWords[lang];
  const [open, setOpen] = useState(initiallyOpen);
  const [noticeError, showNoticeError] = useState(false);
  const [noticeBusy, setNoticeBusy] = useState(false);
  const visible = useIsFocused() && appActive;
  const load = useCallback(async () => {
    const [location, battery, notices, network, diagnostics] = await Promise.allSettled([
      locationDiagnostics(), isLowPowerModeEnabledAsync(), gpsNoticesEnabled(), getNetworkStateAsync(), gpsDiagnostics(),
    ]);
    return { location: location.status === 'fulfilled' ? location.value : null, battery: battery.status === 'fulfilled' ? battery.value : null,
      notices: notices.status === 'fulfilled' && notices.value,
      network: network.status === 'fulfilled' ? network.value.isInternetReachable ?? network.value.isConnected : undefined,
      diagnostics: diagnostics.status === 'fulfilled' ? diagnostics.value : null };
  }, []);
  const { data, refresh } = useAtlasQuery('gps-diagnostics', load, gps?.error ?? undefined, open && visible);
  const state = useTrackingState(gps, automatic || !!trip, trackingPaused, visible);
  const boolean = (value?: boolean | null) => value == null ? words.no : value ? (lang === 'es' ? 'Sí' : 'Yes') : 'No';
  const timestamp = (value?: number | null) => value ? new Date(value).toLocaleString(lang) : words.no;
  const error = gps?.error && gps.error in t ? t[gps.error as StringKey] : null;
  const samples = data?.diagnostics;
  const config = Constants.expoConfig;
  const build = Platform.OS === 'ios' ? config?.ios?.buildNumber : config?.android?.versionCode;
  const stop = samples?.stop_reason;
  const stopCopy = stop && (stop in words ? words[stop as 'user' | 'interrupted' | 'simulation' | 'appBackground'] : t[stop as StringKey]);
  const rejection = samples?.last_rejection as 'accuracy' | 'alreadyProcessed' | 'invalidOrOld' | undefined;
  const appStates = { active: words.activeApp, inactive: words.inactiveApp, background: words.backgroundApp };
  const deliveredIn = samples?.last_app_state as keyof typeof appStates | undefined;
  const channel = (trip?.profile ?? profile) === 'foreground' ? words.foregroundDelivery : words.backgroundDelivery;

  async function notice(value: boolean) {
    setNoticeBusy(true);
    try { const enabled = await enableGpsNotices(value); showNoticeError(value && !enabled); }
    catch { showNoticeError(true); }
    finally { setNoticeBusy(false); refresh(); }
  }

  return <>
    <Text accessibilityLiveRegion="polite" style={typography.body}>{words[state]} · {words[power]} · {channel}</Text>
    <Action label={words.details} compact secondary onPress={() => setOpen(!open)} />
    {open && <>
      <Text style={typography.eyebrow}>{words.status}</Text>
      <Text style={typography.body}>{words.deviceBuild} · {config?.version ?? words.no} ({build ?? words.no})</Text>
      <Text style={typography.body}>{words.applicationState} · {appStates[AppState.currentState as keyof typeof appStates] ?? words.no}</Text>
      <Text style={typography.body}>{words.foreground} · {boolean(data?.location?.inUse)}</Text>
      <Text style={typography.body}>{words.precisePermission} · {boolean(data?.location?.precise)}</Text>
      <Text style={typography.body}>{words.backgroundPermission} · {boolean(data?.location?.background)}</Text>
      <Text style={typography.body}>{t.location} · {boolean(data?.location?.enabled)}</Text>
      <Text style={typography.body}>{words.task} · {boolean(data?.location?.registered)}</Text>
      <Text style={typography.body}>{words.powerMode} · {boolean(data?.battery)}</Text>
      <Text style={typography.body}>{words.connection} · {boolean(data?.network)}</Text>
      <Text style={typography.body}>{words.inferred} · {words.activity[gps?.motion.activity ?? 'unknown']}</Text>
      <Text style={typography.body}>{words.received} · {timestamp(gps?.last_received)}</Text>
      <Text style={typography.body}>{words.valid} · {timestamp(gps?.last_valid)}</Text>
      <Text style={typography.body}>{words.processed} · {timestamp(gps?.last_processed)}</Text>
      <Text style={typography.body}>{words.precision} · {gps?.accuracy == null ? words.no : `±${Math.round(gps.accuracy)} m`}</Text>
      <Text style={typography.body}>{words.pendingCount} · {gps?.pending ?? words.no}</Text>
      <Text style={typography.body}>{words.counts} · {samples ? `${samples.received} / ${samples.processed} / ${samples.rejected}` : words.no}</Text>
      <Text style={typography.body}>{words.possibleFlight} · {samples?.possible_flight ?? words.no}</Text>
      <Text style={typography.body}>{words.lastDiscard} · {rejection && words[rejection] || words.no}</Text>
      <Text style={typography.body}>{words.nativeDelivery} · {timestamp(samples?.last_delivery)}
        {samples?.last_mode ? ` · ${samples.last_mode === 'foreground' ? words.foregroundDelivery : words.backgroundDelivery}` : ''}
        {deliveredIn && appStates[deliveredIn] ? ` · ${appStates[deliveredIn]}` : ''}</Text>
      <Text style={typography.body}>{words.started} · {timestamp(samples?.started_at)}</Text>
      <Text style={typography.body}>{words.stoppedAt} · {timestamp(samples?.stopped_at)}{stopCopy ? ` · ${stopCopy}` : ''}</Text>
      {!!error && <Text style={typography.body}>{words.lastError} · {error}</Text>}
      {profile !== 'foreground' && <Text style={typography.small}>{words.batteryHelp}</Text>}
      <Text style={typography.small}>{words.privacy}</Text>
      <Text style={typography.small}>{words.serviceNotice}</Text>
      <View style={foundation.actions}><Text style={typography.body}>{words.notifications}</Text>
        <Switch accessibilityLabel={words.notifications} disabled={!data || noticeBusy} value={data?.notices ?? false} onValueChange={(value) => { void notice(value); }} />
      </View>
      {noticeError && <Text accessibilityRole="alert" style={typography.small}>{words.noticeDenied}</Text>}
      <View style={foundation.actions}>
        <Action label={words.refresh} compact secondary onPress={refresh} />
        {(automatic || trip) && !trackingPaused && <Action label={t.retry} disabled={busy} compact secondary onPress={async () => {
          await retryTracking(); refresh();
        }} />}
        <Action label={t.systemSettings} compact secondary onPress={() => openLocationSettings(false)} />
      </View>
    </>}
  </>;
}
