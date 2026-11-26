// Coordina el progrés compartit, les preferències i el cicle de vida dels viatges.
import { getLocales } from 'expo-localization';
import type { LocationSubscription } from 'expo-location';
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  activeTrip, beginForegroundSegment, createTrip, eraseProgress, finishTrip, getUnlockedBadges, latestFix, listTrips,
  pauseTrip, recordFixes, resumeTrip,
} from '../database/explorationRepository';
import { getProgressStats, updateTripEntry } from '../database/atlasRepository';
import { getPreferences, savePreference } from '../database/preferences';
import { type LanguagePreference, type StringKey, translations } from '../i18n/strings';
import { recordLocations, subscribeToRecordings } from '../location/recordings';
import { isBackgroundTrackingRegistered, startBackgroundTracking, stopBackgroundTracking, trackingPermission, watchLocation } from '../location/tracking';
import type { FogUpdate } from '../maps/useFog';
import type { ExplorationScope, Fix, ProgressStats, TrackingProfile, Trip } from '../types/exploration';
import { exportLocalBackup, removeTemporaryBackups } from './localBackup';

const emptyStats: ProgressStats = { cells: 0, area: 0, meters: 0, longest: 0, trips: 0,
  countries: 0, cities: 0, days: 0, recordMeters: 0, durationMs: 0 };
const emptyProgress = { trips: [] as Trip[], stats: emptyStats, fix: null as Fix | null, unlockedBadges: [] as string[] };

function useExplorationState() {
  const [ready, setReady] = useState(false);
  const [welcomed, setWelcomed] = useState(false);
  const [preference, setPreference] = useState<LanguagePreference>('system');
  const [systemLanguage, setSystemLanguage] = useState(() => getLocales()[0]?.languageCode);
  const [profile, setProfile] = useState<TrackingProfile>('foreground');
  const [{ trips, stats, unlockedBadges, fix }, setProgress] = useState(emptyProgress);
  const trip = trips.find((item) => item.endedAt === null) ?? null;
  const [scope, setScope] = useState<ExplorationScope>('real');
  const scopeRef = useRef<ExplorationScope>('real');
  const [fogUpdate, setFogUpdate] = useState<FogUpdate>({ revision: 0, newCells: [] });
  const [fogEpoch, setFogEpoch] = useState(0);
  const [error, setError] = useState<StringKey | null>(null);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [busy, setBusy] = useState(false);
  const commandRunning = useRef(false);
  const refreshId = useRef(0);
  const stopForeground = useRef(() => {});
  const nativeQueue = useRef(Promise.resolve());
  const nativeSession = useRef<number | undefined>(undefined);
  const lang = preference === 'system' ? (systemLanguage === 'es' ? 'es' : 'en') : preference;
  const t = translations[lang];
  const tripId = trip?.id;
  const tripProfile = trip?.profile;
  const startedAt = trip?.startedAt;
  const recordingSince = trip?.recordingSince;
  const trackingPaused = trip?.pausedAt != null;

  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    const current = scopeRef.current;
    const [nextTrips, nextStats, lastFix, badges] = await Promise.all([
      listTrips(current), getProgressStats(current), latestFix(current), getUnlockedBadges(current),
    ]);
    if (id !== refreshId.current || current !== scopeRef.current) return;
    setProgress({ trips: nextTrips, stats: nextStats, unlockedBadges: badges, fix: lastFix });
  }, []);

  const updateFog = useCallback((newCells: string[]) => {
    setFogUpdate((current) => ({ revision: current.revision + 1, newCells }));
  }, []);

  const load = useCallback(async () => {
    try {
      const saved = await getPreferences();
      setPreference(saved.language === 'es' || saved.language === 'en' ? saved.language : 'system');
      setProfile(saved.trackingProfile === 'background' || saved.trackingProfile === 'battery' ? saved.trackingProfile : 'foreground');
      setWelcomed(saved.welcomed === 'true');
      await refresh();
      setReady(true);
      setError(null);
    } catch {
      setError('databaseError');
    }
  }, [refresh]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  useEffect(() => {
    if (!ready) return;
    const unsubscribe = subscribeToRecordings((newCells) => {
      if (scopeRef.current !== 'real' || AppState.currentState === 'background') return;
      if (newCells.length) updateFog(newCells);
      void refresh().catch(() => setError('databaseError'));
    });
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      if (state === 'active') {
        setSystemLanguage(getLocales()[0]?.languageCode);
        updateFog([]);
        void refresh().catch(() => setError('databaseError'));
      }
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [ready, refresh, updateFog]);

  const scheduleNative = useCallback((work: () => Promise<void>) => {
    const operation = nativeQueue.current.then(work);
    nativeQueue.current = operation.catch(() => undefined);
    return operation;
  }, []);

  const stopNative = useCallback(async () => {
    nativeSession.current = undefined;
    await stopBackgroundTracking();
  }, []);

  const applyBackground = useCallback(async (session: Trip) => {
    if (session.profile === 'foreground') return;
    if (nativeSession.current === session.recordingSince && await isBackgroundTrackingRegistered()) return;
    try {
      await startBackgroundTracking(session.profile, t.notificationBody);
      nativeSession.current = session.recordingSince;
    } catch {
      await pauseTrip(session.id);
      await refresh();
      setError('trackingError');
      await stopNative();
    }
  }, [t.notificationBody, refresh, stopNative]);

  useEffect(() => {
    if (!ready || !appActive || scope !== 'real') return;
    let cancelled = false;
    void scheduleNative(async () => {
      if (cancelled || AppState.currentState === 'background') return;
      const current = await activeTrip();
      if (cancelled || current?.id !== tripId || current?.recordingSince !== recordingSince) return;
      if (!current || current.pausedAt !== null || current.profile === 'foreground') {
        await stopNative();
        return;
      }
      const issue = await trackingPermission(current.profile);
      if (cancelled || AppState.currentState !== 'active') return;
      if (issue) {
        await pauseTrip(current.id);
        await refresh();
        setError(issue);
        await stopNative();
      } else await applyBackground(current);
    }).catch(() => {
      if (!cancelled) {
        setError('trackingError');
      }
    });
    return () => { cancelled = true; };
  }, [ready, appActive, scope, tripProfile, tripId, recordingSince, trackingPaused, applyBackground, scheduleNative, stopNative, refresh]);

  useEffect(() => {
    if (!appActive || scope !== 'real' || tripProfile !== 'foreground' || tripId === undefined || trackingPaused) return;
    let cancelled = false;
    let subscription: LocationSubscription | undefined;
    const stop = () => {
      cancelled = true;
      subscription?.remove();
      subscription = undefined;
    };
    stopForeground.current = stop;
    const onError = async (issue: StringKey = 'trackingError') => {
      if (cancelled) return;
      stop();
      await pauseTrip(tripId);
      await refresh();
      setError(issue);
    };
    const fail = () => { void onError().catch(() => setError('databaseError')); };
    void (async () => {
      const issue = await trackingPermission('foreground');
      if (cancelled) return;
      if (issue) return onError(issue);
      await beginForegroundSegment(tripId);
      if (cancelled) return;
      const watchingSince = Date.now();
      const watch = await watchLocation((location) => {
        if (cancelled || AppState.currentState !== 'active' || location.timestamp < watchingSince) return;
        void recordLocations([location], 'foreground', tripId).catch(() => setError('databaseError'));
      }, fail);
      if (cancelled) watch.remove();
      else subscription = watch;
    })().catch(fail);
    return stop;
  }, [appActive, scope, tripProfile, tripId, recordingSince, trackingPaused, refresh]);

  useEffect(() => {
    if (!__DEV__ || scope !== 'simulation' || tripId === undefined || startedAt === undefined) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- La ruta de proves no es carrega en producció.
    const { simulatedRoute, simulationIntervalMs } = require('../development/simulationRoute') as typeof import('../development/simulationRoute');
    const route = simulatedRoute(startedAt);
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function step(index: number) {
      if (cancelled) return;
      try {
        if (index === route.length) {
          await finishTrip(tripId!, 'simulation');
          if (!cancelled) await refresh();
          return;
        }
        const result = await recordFixes([route[index]], 'foreground', tripId, 'simulation');
        if (cancelled || !result) return;
        if (result.newCells.length) updateFog(result.newCells);
        await refresh();
        if (!cancelled) timer = setTimeout(() => { void step(index + 1); }, simulationIntervalMs);
      } catch {
        if (!cancelled) setError('databaseError');
      }
    }
    timer = setTimeout(() => { void step(0); }, simulationIntervalMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scope, tripId, startedAt, refresh, updateFog]);

  async function run(command: () => Promise<void>, failure: StringKey = 'databaseError') {
    if (commandRunning.current) return false;
    commandRunning.current = true;
    setBusy(true);
    setError(null);
    try {
      await command();
      return true;
    } catch {
      setError(failure);
      return false;
    } finally {
      setBusy(false);
      commandRunning.current = false;
    }
  }

  async function activateTrackingMode(next: TrackingProfile) {
    const issue = await trackingPermission(next, () => new Promise<boolean>((resolve) => {
      Alert.alert(t.profileBackground, t.backgroundPermissionExplanation, [
        { text: t.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: t.continue, onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    }));
    if (issue) setError(issue);
    return !issue;
  }

  async function prepareNativeSession(id: number) {
    await scheduleNative(async () => {
      const current = await activeTrip();
      if (current?.id === id && current.pausedAt === null && AppState.currentState === 'active') await applyBackground(current);
    });
  }

  return {
    ready, welcomed, lang, t, preference, profile, trip, trips, stats, unlockedBadges, fix, fogUpdate, fogEpoch, scope, error, busy, trackingPaused,
    load,
    dismissError: () => setError(null),
    completeWelcome: () => run(async () => {
      await savePreference('welcomed', 'true');
      setWelcomed(true);
    }),
    changeLanguage: (next: LanguagePreference) => run(async () => {
      await savePreference('language', next);
      setPreference(next);
    }),
    changeProfile: (value: TrackingProfile) => run(async () => {
      const current = await activeTrip();
      if (current?.pausedAt === null) return;
      await savePreference('trackingProfile', value);
      setProfile(value);
    }),
    changeSimulation: (enabled: boolean) => run(async () => {
      if (!__DEV__ || await activeTrip()) return;
      const unfinished = await activeTrip('simulation');
      if (unfinished) await finishTrip(unfinished.id, 'simulation');
      const next = enabled ? 'simulation' : 'real';
      scopeRef.current = next;
      setScope(next);
      setProgress(emptyProgress);
      setFogEpoch((value) => value + 1);
      updateFog([]);
      await refresh();
    }),
    resetProgress: () => run(async () => {
      if (!(await eraseProgress(scope))) return;
      setFogEpoch((value) => value + 1);
      updateFog([]);
      await refresh();
    }),
    exportBackup: () => run(async () => {
      if (scope !== 'real') return;
      if (await exportLocalBackup(t.exportBackup)) Alert.alert(t.backupSaved);
    }, 'backupError'),
    erasePersonalData: () => run(async () => {
      stopForeground.current();
      await eraseProgress('real', true);
      const stopped = scheduleNative(stopNative);
      setFogEpoch((value) => value + 1);
      updateFog([]);
      setPreference('system');
      setProfile('foreground');
      setWelcomed(false);
      await Promise.all([stopped, refresh()]);
      if (__DEV__) await eraseProgress('simulation', true);
      removeTemporaryBackups();
      await OfflineManager.clearAmbientCache();
    }),
    startTrip: () => run(async () => {
      if (__DEV__ && scope === 'simulation') {
        await createTrip('foreground', 'simulation');
        await refresh();
        return;
      }
      if (!(await activateTrackingMode(profile))) return;
      const id = await createTrip(profile);
      if (profile !== 'foreground') await prepareNativeSession(id);
      await refresh();
    }, 'trackingError'),
    stopTrip: () => run(async () => {
      if (tripId === undefined) return;
      stopForeground.current();
      await finishTrip(tripId, scope);
      try {
        if (scope === 'real') await scheduleNative(stopNative);
      } finally { await refresh(); }
    }, 'trackingError'),
    pauseTrip: () => run(async () => {
      if (tripId === undefined || scope !== 'real') return;
      stopForeground.current();
      await pauseTrip(tripId);
      try { await scheduleNative(stopNative); } finally { await refresh(); }
    }, 'trackingError'),
    resumeTrip: () => run(async () => {
      if (tripId === undefined || scope !== 'real' || !(await activateTrackingMode(profile))) return;
      await resumeTrip(tripId, profile);
      if (profile !== 'foreground') await prepareNativeSession(tripId);
      await refresh();
    }, 'trackingError'),
    updateJournal: (id: number, name: string, notes: string) => run(async () => {
      await updateTripEntry(id, name, notes, scope);
      await refresh();
    }),
  };
}

const ExplorationContext = createContext<ReturnType<typeof useExplorationState> | null>(null);

export function ExplorationProvider({ children }: PropsWithChildren) {
  const value = useExplorationState();
  return <ExplorationContext.Provider value={value}>{children}</ExplorationContext.Provider>;
}

export function useExploration() {
  const value = useContext(ExplorationContext);
  if (!value) throw new Error('ExplorationProvider is required.');
  return value;
}
