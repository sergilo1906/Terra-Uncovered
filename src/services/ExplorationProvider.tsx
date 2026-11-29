// Coordina el progrés compartit, les preferències i el cicle de vida dels viatges.
import { getLocales } from 'expo-localization';
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  activeTrip, createTrip, eraseProgress, finishTrip, readExplorationProgress, recordFixes,
} from '../database/explorationRepository';
import { deleteTripEntry, updateTripEntry } from '../database/atlasRepository';
import { localDataFailure } from '../database/failures';
import { gpsSnapshot, setAutomaticCapture, setGpsPaused } from '../database/gpsInbox';
import { resolveSimulatedLandmarkSamples } from '../database/landmarkVisits';
import { getPreferences, savePreference } from '../database/preferences';
import { processUnlocks } from '../database/unlocks';
import type { SimulationScenario } from '../development/simulationRoute';
import type { SavedStroke } from '../exploration/territory';
import { type LanguagePreference, type StringKey, translations } from '../i18n/strings';
import { adaptVisibleCapture } from '../location/captureService';
import { recoverRecordings, subscribeToRecordings } from '../location/recordings';
import { trackingPermission } from '../location/tracking';
import { useExpeditionTracking } from '../location/useExpeditionTracking';
import type { FogUpdate } from '../maps/useFog';
import type { ExplorationScope, GpsPower, ProgressStats, TrackingProfile } from '../types/exploration';
import { exportLocalBackup, importLocalBackup, removeTemporaryBackups, type RequestBackupKey } from './localBackup';
import { clearShareExports, pruneShareExports } from './shareExports';

const emptyStats: ProgressStats = { cells: 0, area: 0, meters: 0, longest: 0, trips: 0,
  countries: 0, cities: 0, regions: 0, activeWeeks: 0, completedLongest: 0, days: 0, recordMeters: 0, durationMs: 0 };
const emptyProgress: Awaited<ReturnType<typeof readExplorationProgress>> = {
  trip: null, stats: emptyStats, fix: null, unlockedBadges: [],
};

function useExplorationState() {
  const [ready, setReady] = useState(false);
  const [welcomed, setWelcomed] = useState(false);
  const [preference, setPreference] = useState<LanguagePreference>('system');
  const [systemLanguage, setSystemLanguage] = useState(() => getLocales()[0]?.languageCode);
  const [profile, setProfile] = useState<TrackingProfile>('background');
  const [power, setPower] = useState<GpsPower>('balanced');
  const [gps, setGps] = useState<Awaited<ReturnType<typeof gpsSnapshot>>>();
  const [automatic, setAutomatic] = useState(false);
  const [{ trip, stats, unlockedBadges, fix }, setProgress] = useState(emptyProgress);
  const [journalRevision, changeJournal] = useState(0);
  const [scope, setScope] = useState<ExplorationScope>('real');
  const scopeRef = useRef<ExplorationScope>('real');
  const [fogUpdate, setFogUpdate] = useState<FogUpdate>({ revision: 0, strokes: [] });
  const [scenario, setScenario] = useState<SimulationScenario>('urban');
  const [fogEpoch, setFogEpoch] = useState(0);
  const [error, setError] = useState<StringKey | null>(null);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [localAtlasOnly, setLocalAtlasOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const commandRunning = useRef(false);
  const refreshId = useRef(0);
  const lang = preference === 'system' ? (systemLanguage === 'es' ? 'es' : 'en') : preference;
  const t = translations[lang];
  const tripId = trip?.id;
  const startedAt = trip?.startedAt;

  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    const current = scopeRef.current;
    const [progress, tracking] = await Promise.all([readExplorationProgress(current), current === 'real' ? gpsSnapshot() : undefined]);
    // Una consulta antiga no ha de tapar una lectura nova o dades d'una altra base.
    if (id !== refreshId.current || current !== scopeRef.current) return;
    setProgress(progress);
    setGps(tracking);
  }, []);

  const updateFog = useCallback((strokes: SavedStroke[]) => {
    setFogUpdate((current) => ({ revision: current.revision + 1, strokes }));
  }, []);

  const { trackingPaused, clearCaptureBlock, stopAfterReadFailure, syncCapture, requestStop, pauseCapture, resumeCapture } =
    useExpeditionTracking({ trip, ready, active: appActive, real: scope === 'real', automatic, paused: gps?.paused === 1,
      profile, power, notice: t.notificationBody, refresh, reportError: setError });

  function resetFogCache() {
    // Si canvia la base de dades, el mapa torna a llegir les tessel·les encara que la càmera no es mogui.
    setFogEpoch((value) => value + 1);
    updateFog([]);
  }

  const load = useCallback(async () => {
    try {
      const saved = await getPreferences();
      setPreference(saved.language === 'es' || saved.language === 'en' ? saved.language : 'system');
      setProfile(saved.trackingProfile === 'foreground' || saved.trackingProfile === 'battery' ? saved.trackingProfile : 'background');
      setPower(saved.gpsPower === 'high' || saved.gpsPower === 'saving' ? saved.gpsPower : saved.trackingProfile === 'battery' ? 'saving' : 'balanced');
      setAutomatic(saved.automaticExploration === 'true');
      setWelcomed(saved.welcomed === 'true');
      setLocalAtlasOnly(saved.localAtlasOnly === 'true');
      await refresh();
      setReady(true);
      setError(null);
      void recoverRecordings(true).catch(() => setError('trackingError'));
    } catch (failure) {
      stopAfterReadFailure();
      setError(localDataFailure(failure) ?? 'databaseError');
    }
  }, [refresh, stopAfterReadFailure]);

  useEffect(() => {
    try { removeTemporaryBackups(); } catch { /* El cau es tornarà a comprovar a l'inici següent. */ }
    try { pruneShareExports(); } catch { /* L'error de cau no afecta les dades originals. */ }
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (!ready) return;
    const unsubscribe = subscribeToRecordings((strokes, journalChanged) => {
      if (scopeRef.current !== 'real' || AppState.currentState !== 'active') return;
      if (strokes.length) updateFog(strokes);
      if (journalChanged) changeJournal((value) => value + 1);
      adaptVisibleCapture(t.notificationBody);
      void refresh().catch(() => setError('databaseError'));
    });
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      if (state === 'active') {
        setSystemLanguage(getLocales()[0]?.languageCode);
        // El GPS de fons pot haver escrit a SQLite mentre la pantalla era tancada.
        updateFog([]);
        void refresh().catch(() => setError('databaseError'));
        if (scopeRef.current === 'real') void recoverRecordings(true).catch(() => setError('trackingError'));
      }
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [ready, refresh, updateFog, t.notificationBody]);

  useEffect(() => {
    if (!__DEV__ || scope !== 'simulation' || trip?.automatic || tripId === undefined || startedAt === undefined) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- La ruta de proves no es carrega en producció.
    const { simulatedRoute, simulationIntervalMs } = require('../development/simulationRoute') as typeof import('../development/simulationRoute');
    const route = simulatedRoute(startedAt, scenario);
    const simulatedTripId = tripId;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function step(index: number) {
      if (cancelled) return;
      try {
        if (index === route.length) {
          await finishTrip(simulatedTripId, 'simulation');
          if (!cancelled) await refresh();
          return;
        }
        const result = await recordFixes([route[index]], 'foreground', simulatedTripId, 'simulation', true);
        if (cancelled) return;
        if (result?.strokes.length) updateFog(result.strokes);
        if (result?.queuedPlaces) await resolveSimulatedLandmarkSamples();
        if (result?.strokes.length || result?.queuedPlaces) await processUnlocks('simulation');
        if (result) await refresh();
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
  }, [scope, tripId, trip?.automatic, startedAt, scenario, refresh, updateFog]);

  async function run(command: () => Promise<void>, failure: StringKey = 'databaseError', showAlert = false) {
    // Una doble pulsació no ha d'obrir dos selectors ni iniciar dues expedicions.
    if (commandRunning.current) return false;
    commandRunning.current = true;
    setBusy(true);
    setError(null);
    try {
      await command();
      return true;
    } catch (cause) {
      const local = localDataFailure(cause);
      if (showAlert) Alert.alert(t[local === 'storageFull' ? local : failure]);
      else setError(local ?? failure);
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
    if (!issue) return next;
    setError(issue);
    if (issue === 'backgroundDenied' && !await trackingPermission('foreground')) {
      await savePreference('trackingProfile', 'foreground');
      setProfile('foreground');
      return 'foreground' as const;
    }
    return null;
  }

  const openExpedition = useCallback(async (next: TrackingProfile, currentScope: ExplorationScope) => {
    let current = await activeTrip(currentScope);
    if (!current) {
      clearCaptureBlock();
      try {
        await createTrip(next, currentScope);
      } catch (failure) {
        // Una reobertura o una resposta tardana pot arribar després que SQLite ja hagi desat el viatge.
        current = await activeTrip(currentScope);
        if (!current) throw failure;
      }
      current ??= await activeTrip(currentScope);
    }
    if (!current) throw new Error('Missing active expedition.');
    const expedition = current;
    setProgress((previous) => ({ ...previous, trip: expedition }));
    if (currentScope === 'real') await syncCapture();
    await refresh();
  }, [clearCaptureBlock, syncCapture, refresh]);

  return {
    ready, welcomed, lang, t, preference, profile, trip, journalRevision, stats, unlockedBadges, fix, fogUpdate, fogEpoch,
    scope, error, busy, trackingPaused, scenario, appActive, localAtlasOnly, automatic, gps, power,
    changeScenario: (value: SimulationScenario) => { if (__DEV__ && scope === 'simulation' && !trip && !busy) setScenario(value); },
    load,
    dismissError: () => setError(null),
    refreshSimulation: async () => {
      if (__DEV__ && scopeRef.current === 'simulation') { resetFogCache(); changeJournal((value) => value + 1); await refresh(); }
    },
    completeWelcome: () => run(async () => {
      await savePreference('welcomed', 'true');
      setWelcomed(true);
    }),
    changeLanguage: (next: LanguagePreference) => run(async () => {
      await savePreference('language', next);
      setPreference(next);
    }),
    changeLocalAtlas: (enabled: boolean) => run(async () => {
      await savePreference('localAtlasOnly', String(enabled));
      setLocalAtlasOnly(enabled);
    }),
    changePower: (value: GpsPower) => run(async () => {
      await savePreference('gpsPower', value);
      setPower(value);
    }, 'trackingError'),
    changeBackground: (value: boolean) => run(async () => {
      await recoverRecordings(true);
      if (trip && !trackingPaused) return;
      const next = value ? await activateTrackingMode('background') : 'foreground';
      if (next) { await savePreference('trackingProfile', next); setProfile(next); }
    }, 'trackingError'),
    changeAutomatic: async (value: boolean) => {
      let changed = false;
      const saved = await run(async () => {
        if (scopeRef.current !== 'real') return;
        const next = value ? await activateTrackingMode(profile) : profile;
        if (!next) return;
        if (!value) await pauseCapture();
        await setAutomaticCapture(value);
        setAutomatic(value);
        if (value && trackingPaused) await resumeCapture(next);
        else if (value) await syncCapture();
        else clearCaptureBlock();
        await refresh();
        changed = true;
      }, 'trackingError');
      return saved && changed;
    },
    changeSimulation: (enabled: boolean) => run(async () => {
      if (!__DEV__ || await activeTrip()) return;
      const unfinished = await activeTrip('simulation');
      if (unfinished) await finishTrip(unfinished.id, 'simulation');
      const next = enabled ? 'simulation' : 'real';
      scopeRef.current = next;
      setScope(next);
      setProgress(emptyProgress);
      resetFogCache();
      await refresh();
    }),
    resetProgress: () => run(async () => {
      if (!(await eraseProgress(scope))) return;
      resetFogCache();
      await refresh();
    }),
    exportBackup: (requestKey: RequestBackupKey) => run(async () => {
      if (scope !== 'real') return;
      if (await exportLocalBackup(t.exportBackup, requestKey)) Alert.alert(t.backupSaved);
    }, 'backupError', true),
    importBackup: (requestKey: RequestBackupKey) => run(async () => {
      if (scope !== 'real' || (automatic && !trackingPaused) || await activeTrip()) return;
      const restored = await importLocalBackup(() => new Promise<boolean>((resolve) => {
        Alert.alert(t.importBackup, t.importBackupConfirm, [
          { text: t.cancel, style: 'cancel', onPress: () => resolve(false) },
          { text: t.restoreBackup, style: 'destructive', onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) });
      }), requestKey);
      if (!restored) return;
      resetFogCache();
      changeJournal((value) => value + 1);
      await load();
      Alert.alert(t.restoredBackup);
    }, 'importBackupError', true),
    erasePersonalData: () => run(async () => {
      const stopped = requestStop();
      await eraseProgress('real', true);
      resetFogCache();
      setPreference('system');
      setProfile('background');
      setPower('balanced');
      setLocalAtlasOnly(false);
      setAutomatic(false);
      setWelcomed(false);
      await Promise.all([stopped, refresh()]);
      clearCaptureBlock();
      if (__DEV__) await eraseProgress('simulation', true);
      removeTemporaryBackups();
      clearShareExports();
      await OfflineManager.clearAmbientCache();
    }),
    startTrip: () => run(async () => {
      if (__DEV__ && scope === 'simulation') {
        await openExpedition('foreground', 'simulation');
        return;
      }
      const next = await activateTrackingMode(profile);
      if (!next) return;
      await recoverRecordings(true);
      await setGpsPaused(false);
      await openExpedition(next, 'real');
    }, 'trackingError'),
    stopTrip: () => run(async () => {
      if (tripId === undefined) return;
      const stopped = scope === 'real' ? requestStop() : undefined;
      if (scope === 'real') {
        await setGpsPaused(true);
        await recoverRecordings(true);
        if (automatic) { await setAutomaticCapture(false); setAutomatic(false); }
      }
      await finishTrip(tripId, scope);
      try {
        const result = await stopped;
        if (result?.status === 'rejected') throw result.reason;
      } finally {
        await refresh();
        clearCaptureBlock();
      }
    }, 'trackingError'),
    pauseTrip: () => run(pauseCapture, 'trackingError'),
    resumeTrip: () => run(async () => {
      if ((!automatic && tripId === undefined) || scope !== 'real') return;
      const next = await activateTrackingMode(profile);
      if (next) await resumeCapture(next);
    }, 'trackingError'),
    updateJournal: (id: number, name: string, notes: string) => run(async () => {
      await updateTripEntry(id, name, notes, scope);
      if (id === tripId) await refresh();
      changeJournal((value) => value + 1);
    }),
    removeJournal: (id: number) => run(async () => {
      await deleteTripEntry(id, scope);
      changeJournal((value) => value + 1);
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
