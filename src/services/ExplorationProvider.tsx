// Coordina el progrés compartit, les preferències i el cicle de vida dels viatges.
import { getLocales } from 'expo-localization';
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  activeTrip, createTrip, eraseProgress, finishTrip, readExplorationProgress, recordFixes,
} from '../database/explorationRepository';
import { deleteTripEntry, updateTripEntry } from '../database/atlasRepository';
import { localDataFailure } from '../database/failures';
import { finishWithAutomaticCapture, gpsSnapshot, setAutomaticCapture, setExpeditionPaused, setGpsPaused } from '../database/gpsInbox';
import { resolveSimulatedLandmarkSamples } from '../database/landmarkVisits';
import { getPreferences, hasPersonalHistory, savePreference, saveWelcome } from '../database/preferences';
import { processUnlocks } from '../database/unlocks';
import type { SimulationScenario } from '../development/simulationRoute';
import type { SavedStroke } from '../exploration/territory';
import { type CatalogPolicy, saveCatalogPolicy } from '../geography/automaticCatalogs';
import { useCatalogDownloads } from '../geography/useCatalogDownloads';
import { clearCatalogTransfers } from '../geography/download';
import { gpsWords } from '../i18n/gps';
import { offlineWords } from '../i18n/offline';
import { type LanguagePreference, type StringKey, translations } from '../i18n/strings';
import { adaptVisibleCapture } from '../location/captureService';
import { cancelMapPosition, locateForMap } from '../location/mapPosition';
import { recoverRecordings, subscribeToRecordings } from '../location/recordings';
import { trackingPermission } from '../location/tracking';
import { useExpeditionTracking } from '../location/useExpeditionTracking';
import type { FogUpdate } from '../maps/useFog';
import type { ExplorationScope, GpsPower, ProgressStats, TrackingProfile } from '../types/exploration';
import { formatArea, formatNumber, type Units } from '../utils/format';
import { eraseRecoveryFiles, exportLocalBackup, importLocalBackup, removeTemporaryBackups, restoreLocalRecovery,
  type BackupSummary, type RequestBackupKey } from './localBackup';
import { forgetBackupDevice, recordGeneratedBackup, runScheduledBackup } from './backupSchedule';
import { eraseBetaMetrics, recordBeta, recordBetaGpsIssue } from './betaMetrics';
import { restoredWelcome, type WelcomeStep } from './onboarding';
import { queueProgressRefresh } from './progressRefresh';
import { clearShareExports, pruneShareExports } from './shareExports';

const emptyStats: ProgressStats = { cells: 0, area: 0, meters: 0, longest: 0, trips: 0,
  countries: 0, cities: 0, regions: 0, activeWeeks: 0, completedLongest: 0, days: 0, recordMeters: 0, durationMs: 0 };
const emptyProgress: Awaited<ReturnType<typeof readExplorationProgress>> = {
  trip: null, stats: emptyStats, fix: null, unlockedBadges: [],
};

function useExplorationState() {
  const [ready, setReady] = useState(false);
  const [welcomeStage, setWelcomeStage] = useState<WelcomeStep>('story');
  const welcomed = welcomeStage === 'complete';
  const [progressReady, setProgressReady] = useState(false);
  const [preference, setPreference] = useState<LanguagePreference>('system');
  const [units, setUnits] = useState<Units>('metric');
  const [limitMotion, setLimitMotion] = useState(false);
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
  const [catalogPolicy, setCatalogPolicy] = useState<CatalogPolicy>('off');
  const [busy, setBusy] = useState(false);
  const commandRunning = useRef(false);
  const initializationRunning = useRef(false);
  const opened = useRef(false);
  const leftForeground = useRef(false);
  const refreshId = useRef(0);
  const dismissError = useCallback(() => setError(null), []);
  const lang = preference === 'system' ? (systemLanguage === 'es' ? 'es' : 'en') : preference;
  const t = translations[lang];
  const tripId = trip?.id;
  const startedAt = trip?.startedAt;

  const [enqueueRefresh] = useState(queueProgressRefresh);
  const refresh = useCallback(() => {
    refreshId.current++;
    return enqueueRefresh(async () => {
      const id = refreshId.current;
      const current = scopeRef.current;
      // Esperem que acabin totes dues connexions abans que la cua permeti la lectura següent.
      const [progress, tracking] = await Promise.allSettled([
        readExplorationProgress(current), current === 'real' ? gpsSnapshot() : undefined,
      ]);
      if (progress.status === 'rejected') throw progress.reason;
      if (tracking.status === 'rejected') throw tracking.reason;
      // Una consulta antiga no ha de tapar una lectura nova o dades d'una altra base.
      if (id !== refreshId.current || current !== scopeRef.current) return;
      setProgress(progress.value);
      setGps(tracking.value);
      setProgressReady(true);
    });
  }, [enqueueRefresh]);

  const updateFog = useCallback((strokes: SavedStroke[]) => {
    setFogUpdate((current) => ({ revision: current.revision + 1, strokes }));
  }, []);
  const catalogsApplied = useCallback(() => {
    setFogEpoch((epoch) => epoch + 1);
    void refresh().catch(() => setError('databaseError'));
  }, [refresh]);
  useCatalogDownloads(ready && appActive && scope === 'real', catalogPolicy, catalogsApplied, localAtlasOnly);
  useEffect(() => {
    if (!ready || !appActive || scope !== 'real' || busy) return;
    const timer = setTimeout(() => { void runScheduledBackup(); }, 4_000);
    return () => clearTimeout(timer);
  }, [ready, appActive, scope, busy]);

  const { trackingPaused, clearCaptureBlock, stopAfterReadFailure, syncCapture, requestStop, pauseCapture, resumeCapture } =
    useExpeditionTracking({ trip, ready, active: appActive, real: scope === 'real', automatic, paused: gps?.paused === 1,
      profile, power, notice: t.notificationBody, refresh, reportError: setError });

  function resetFogCache() {
    // Si canvia la base de dades, el mapa torna a llegir les tessel·les encara que la càmera no es mogui.
    setFogEpoch((value) => value + 1);
    updateFog([]);
  }

  const load = useCallback(async () => {
    // L'error deixa pas a la càrrega i la mateixa inicialització només s'executa una vegada.
    if (initializationRunning.current) return;
    initializationRunning.current = true;
    setError(null);
    try {
      const saved = await getPreferences();
      setPreference(saved.language === 'es' || saved.language === 'en' ? saved.language : 'system');
      setUnits(saved.units === 'imperial' ? 'imperial' : 'metric');
      setLimitMotion(saved.limitMotion === 'true');
      setProfile(saved.trackingProfile === 'foreground' || saved.trackingProfile === 'battery' ? saved.trackingProfile : 'background');
      setPower(saved.gpsPower === 'high' || saved.gpsPower === 'saving' ? saved.gpsPower : saved.trackingProfile === 'battery' ? 'saving' : 'balanced');
      setAutomatic(saved.automaticExploration === 'true');
      setWelcomeStage(restoredWelcome(saved, saved.welcomed !== 'true' && await hasPersonalHistory()));
      setLocalAtlasOnly(saved.localAtlasOnly === 'true');
      setCatalogPolicy(saved.catalogDownloadPolicy === 'wifi' || saved.catalogDownloadPolicy === 'any' ? saved.catalogDownloadPolicy : 'off');
      setReady(true);
      setError(null);
      void refresh().catch((failure) => {
        stopAfterReadFailure();
        setError(localDataFailure(failure) ?? 'databaseError');
      });
      void recoverRecordings(true).catch(() => setError('trackingError'));
    } catch (failure) {
      stopAfterReadFailure();
      setError(localDataFailure(failure) ?? 'databaseError');
      void recordBeta({ databaseError: 1 });
    } finally {
      initializationRunning.current = false;
    }
  }, [refresh, stopAfterReadFailure]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (!ready) return;
    // Les còpies i exportacions temporals es netegen quan la primera vista ja està disponible.
    const cleanup = requestIdleCallback(() => {
      try { removeTemporaryBackups(); } catch { /* Ho tornarem a provar en obrir l'atles. */ }
      try { pruneShareExports(); } catch { /* Les dades originals continuen disponibles. */ }
    });
    return () => cancelIdleCallback(cleanup);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    if (!opened.current && AppState.currentState === 'active') {
      opened.current = true;
      void recordBeta({ open: 1 });
    }
    const unsubscribe = subscribeToRecordings((strokes, journalChanged) => {
      if (scopeRef.current !== 'real' || AppState.currentState !== 'active') return;
      if (strokes.length) updateFog(strokes);
      if (journalChanged) changeJournal((value) => value + 1);
      adaptVisibleCapture(t.notificationBody);
      void refresh().catch(() => setError('databaseError'));
    });
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      if (state === 'background') leftForeground.current = true;
      if (state === 'active') {
        if ((!opened.current || leftForeground.current) && scopeRef.current === 'real') {
          opened.current = true;
          void recordBeta({ open: 1 });
        }
        leftForeground.current = false;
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
      if (scopeRef.current === 'real') void recordBeta(failure === 'trackingError' && !local ? { trackingError: 1 } : { databaseError: 1 });
      if (showAlert) Alert.alert(t[local === 'storageFull' || local === 'backupFileError' || local === 'backupFormatError' ? local : failure]);
      else setError(local ?? failure);
      return false;
    } finally {
      setBusy(false);
      commandRunning.current = false;
    }
  }

  async function activateTrackingMode(next: TrackingProfile) {
    const issue = await trackingPermission(next, () => new Promise<boolean>((resolve) => {
      Alert.alert(gpsWords[lang].background, t.backgroundPermissionExplanation, [
        { text: t.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: t.continue, onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    }));
    // La lectura visual també distingeix un permís aproximat o denegat.
    void locateForMap(false);
    if (!issue) {
      void recordBeta({ precisePermission: 1 });
      return next;
    }
    setError(issue);
    void recordBetaGpsIssue(issue);
    if (issue === 'backgroundDenied' && !await trackingPermission('foreground')) {
      void recordBeta({ precisePermission: 1 });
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

  function confirmRestore(summary: BackupSummary) {
    const number = (value: number) => formatNumber(value, lang);
    const words = offlineWords[lang];
    return new Promise<boolean>((resolve) => {
      const details = [
        formatArea(summary.area, lang, units),
        `${t.cells} ${number(summary.cells)}`,
        `${t.journal} ${number(summary.trips)}`,
        `${t.markers} ${number(summary.markers)}`,
        `${words.photos} ${number(summary.photos)}`,
      ].join(' · ');
      Alert.alert(words.confirmRecovery, `${details}\n\n${words.restoreExplanation}`, [
        { text: t.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: t.restoreBackup, style: 'destructive', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    });
  }

  async function beforeRestore() {
    if (await activeTrip()) throw Error('An expedition is still open.');
    await pauseCapture();
    cancelMapPosition(true);
  }

  async function reloadedBackup() {
    resetFogCache();
    setProgressReady(false);
    changeJournal((value) => value + 1);
    await load();
    Alert.alert(t.restoredBackup);
  }

  return {
    ready, welcomed, welcomeStage, progressReady, lang, t, preference, profile, trip, journalRevision, stats, unlockedBadges, fix, fogUpdate, fogEpoch,
    scope, error, busy, trackingPaused, scenario, appActive, localAtlasOnly, automatic, gps, power, catalogPolicy, units, limitMotion,
    changeCatalogPolicy: (value: CatalogPolicy) => run(async () => {
      await saveCatalogPolicy(value);
      setCatalogPolicy(value);
    }),
    refreshCatalogs: catalogsApplied,
    changeScenario: (value: SimulationScenario) => { if (__DEV__ && scope === 'simulation' && !trip && !busy) setScenario(value); },
    load,
    dismissError,
    refreshSimulation: async () => {
      if (__DEV__ && scopeRef.current === 'simulation') { resetFogCache(); changeJournal((value) => value + 1); await refresh(); }
    },
    showWelcomeLocation: (explain: boolean) => run(async () => {
      const next = explain ? 'location' : 'story';
      await savePreference('welcomeStage', next);
      setWelcomeStage(next);
    }),
    completeWelcome: () => run(async () => {
      await saveWelcome();
      setWelcomeStage('complete');
      void recordBeta({ onboarding: 1 });
    }),
    changeLanguage: (next: LanguagePreference) => run(async () => {
      await savePreference('language', next);
      setPreference(next);
    }),
    changeUnits: (next: Units) => run(async () => {
      await savePreference('units', next);
      setUnits(next);
    }),
    changeMotion: (limit: boolean) => run(async () => {
      await savePreference('limitMotion', String(limit));
      setLimitMotion(limit);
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
    changeAutomatic: async (value: boolean, requested?: TrackingProfile) => {
      let changed = false;
      const saved = await run(async () => {
        if (scopeRef.current !== 'real') return;
        const next = value ? await activateTrackingMode(requested ?? profile) : profile;
        if (!next) return;
        if (!value) await pauseCapture(true);
        if (value && next !== profile) {
          await savePreference('trackingProfile', next);
          setProfile(next);
        }
        await setAutomaticCapture(value);
        setAutomatic(value);
        if (value) void recordBeta({ automatic: 1 });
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
      setProgressReady(false);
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
      const result = await exportLocalBackup(t.exportBackup, requestKey);
      if (!result) return;
      await recordGeneratedBackup(result.time).catch(() => undefined);
      if (result.verifiedDestination) Alert.alert(t.backupSaved);
    }, 'backupError', true),
    importBackup: (requestKey: RequestBackupKey) => run(async () => {
      if (scope !== 'real' || await activeTrip()) return;
      if (await importLocalBackup(confirmRestore, requestKey, beforeRestore)) await reloadedBackup();
    }, 'importBackupError', true),
    restoreRecovery: (file: Parameters<typeof restoreLocalRecovery>[0]) => run(async () => {
      if (scope !== 'real' || await activeTrip()) return;
      if (await restoreLocalRecovery(file, confirmRestore, beforeRestore)) await reloadedBackup();
    }, 'importBackupError', true),
    erasePersonalData: () => run(async () => {
      cancelMapPosition(true);
      const stopped = requestStop();
      await eraseProgress('real', true);
      resetFogCache();
      setPreference('system');
      setUnits('metric');
      setLimitMotion(false);
      setProfile('background');
      setPower('balanced');
      setLocalAtlasOnly(false);
      setAutomatic(false);
      setWelcomeStage('story');
      await Promise.all([stopped, refresh()]);
      clearCaptureBlock();
      if (__DEV__) await eraseProgress('simulation', true);
      removeTemporaryBackups();
      eraseRecoveryFiles();
      await Promise.all([forgetBackupDevice(), clearCatalogTransfers(), eraseBetaMetrics()]);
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
      if (scope === 'real' && automatic) {
        // El sensor continua actiu. Si entra un lot entre el buidatge i el tancament, el processem primer.
        for (let attempt = 0; attempt < 4; attempt++) {
          await recoverRecordings(true);
          if (await finishWithAutomaticCapture(tripId)) {
            changeJournal((value) => value + 1);
            await refresh();
            return;
          }
        }
        throw new Error('The location queue is still processing.');
      }
      const stopped = scope === 'real' ? requestStop() : undefined;
      if (scope === 'real') {
        await setGpsPaused(true);
        await recoverRecordings(true);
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
    pauseTrip: () => run(() => pauseCapture(), 'trackingError'),
    resumeTrip: () => run(async () => {
      if ((!automatic && tripId === undefined) || scope !== 'real') return;
      const next = await activateTrackingMode(profile);
      if (next) await resumeCapture(next);
    }, 'trackingError'),
    pauseExpedition: (paused: boolean) => run(async () => {
      if (!automatic || scope !== 'real' || !trip) return;
      for (let attempt = 0; attempt < 4; attempt++) {
        await recoverRecordings(true);
        if (await setExpeditionPaused(trip.id, paused, trip.profile)) { await refresh(); return; }
      }
      throw new Error('The location queue is still processing.');
    }, 'trackingError'),
    retryTracking: () => run(async () => {
      if (scope !== 'real' || !appActive) return;
      await syncCapture(true);
      await refresh();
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
type ExplorationState = ReturnType<typeof useExplorationState>;
// La capçalera i les pestanyes no han de tornar a renderitzar per cada mostra del GPS.
const AtlasSession = createContext<Pick<ExplorationState, 'ready' | 'welcomed' | 'lang' | 't' | 'scope' | 'fogEpoch' | 'appActive' | 'units' | 'limitMotion'> | null>(null);
const AtlasMessages = createContext<Pick<ExplorationState, 'error' | 't' | 'load' | 'dismissError'> | null>(null);

export function ExplorationProvider({ children }: PropsWithChildren) {
  const value = useExplorationState();
  const { ready, welcomed, lang, t, scope, fogEpoch, appActive, units, error, load, limitMotion } = value;
  const session = useMemo(() => ({ ready, welcomed, lang, t, scope, fogEpoch, appActive, units, limitMotion }),
    [ready, welcomed, lang, t, scope, fogEpoch, appActive, units, limitMotion]);
  const dismissError = value.dismissError;
  const messages = useMemo(() => ({ error, t, load, dismissError }), [error, t, load, dismissError]);
  return <AtlasSession.Provider value={session}><AtlasMessages.Provider value={messages}>
    <ExplorationContext.Provider value={value}>{children}</ExplorationContext.Provider>
  </AtlasMessages.Provider></AtlasSession.Provider>;
}

export function useAtlasSession() {
  const value = useContext(AtlasSession);
  if (!value) throw new Error('ExplorationProvider is required.');
  return value;
}

export function useAtlasMessages() {
  const value = useContext(AtlasMessages);
  if (!value) throw new Error('ExplorationProvider is required.');
  return value;
}

export function useExploration() {
  const value = useContext(ExplorationContext);
  if (!value) throw new Error('ExplorationProvider is required.');
  return value;
}
