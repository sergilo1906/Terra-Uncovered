// Manté el GPS natiu sincronitzat amb l'expedició real desada a SQLite.
import type { LocationSubscription } from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { activeTrip, beginForegroundSegment, pauseTrip, resumeTrip } from '../database/explorationRepository';
import { localDataFailure } from '../database/failures';
import type { StringKey } from '../i18n/strings';
import type { TrackingProfile, Trip } from '../types/exploration';
import { recordLocations } from './recordings';
import { isBackgroundTrackingRegistered, startBackgroundTracking, stopBackgroundTracking, trackingPermission, watchLocation } from './tracking';

export function useExpeditionTracking({ trip, ready, active, real, notification, refresh, reportError }: {
  trip: Trip | null;
  ready: boolean;
  active: boolean;
  real: boolean;
  notification: string;
  refresh: () => Promise<void>;
  reportError: (issue: StringKey) => void;
}) {
  const [blockedId, setBlockedId] = useState<number | null>(null);
  const blockedTrip = useRef<number | null>(null);
  const stopForeground = useRef(() => {});
  const nativeQueue = useRef(Promise.resolve());
  const backgroundSession = useRef<number | undefined>(undefined);
  const tripId = trip?.id;
  const profile = trip?.profile;
  const recordingSince = trip?.recordingSince;
  const trackingPaused = trip?.pausedAt != null || (tripId !== undefined && blockedId === tripId);

  const blockCapture = useCallback((id: number | null) => {
    // La referència talla la captura ara. L'estat actualitza l'indicador de la pantalla.
    blockedTrip.current = id;
    setBlockedId(id);
    if (id !== null) stopForeground.current();
  }, []);

  const queueNativeChange = useCallback((change: () => Promise<void>) => {
    // Primer acaba l'ordre anterior. Així una arrencada tardana no guanya una pausa.
    const operation = nativeQueue.current.then(change);
    nativeQueue.current = operation.catch(() => undefined);
    return operation;
  }, []);

  const stopNative = useCallback(async () => {
    backgroundSession.current = undefined;
    await stopBackgroundTracking();
  }, []);

  const stopAfterReadFailure = useCallback(() => {
    stopForeground.current();
    void stopBackgroundTracking().catch(() => undefined);
  }, []);

  const pauseBackground = useCallback(async (id: number, issue: StringKey) => {
    blockCapture(id);
    reportError(issue);
    try { await stopNative(); } finally {
      await pauseTrip(id);
      await refresh();
    }
  }, [blockCapture, refresh, reportError, stopNative]);

  const syncBackgroundSession = useCallback(async (session: Trip) => {
    if (session.profile === 'foreground' || blockedTrip.current === session.id) return;
    if (backgroundSession.current === session.recordingSince && await isBackgroundTrackingRegistered()) return;
    try {
      await startBackgroundTracking(session.profile, notification);
      backgroundSession.current = session.recordingSince;
    } catch {
      await pauseBackground(session.id, 'trackingError');
    }
  }, [notification, pauseBackground]);

  useEffect(() => {
    if (!ready || !active || !real) return;
    let cancelled = false;
    void queueNativeChange(async () => {
      if (cancelled || AppState.currentState === 'background') return;
      const current = await activeTrip();
      // El valor de React pot haver quedat enrere mentre esperàvem SQLite.
      if (cancelled || current?.id !== tripId || current?.recordingSince !== recordingSince) return;
      if (!current || current.pausedAt !== null || current.profile === 'foreground' || blockedTrip.current === current.id) {
        await stopNative();
        return;
      }
      const issue = await trackingPermission(current.profile);
      if (cancelled || AppState.currentState !== 'active') return;
      if (issue) await pauseBackground(current.id, issue);
      else await syncBackgroundSession(current);
    }).catch(() => { if (!cancelled) reportError('trackingError'); });
    return () => { cancelled = true; };
  }, [ready, active, real, profile, tripId, recordingSince, trackingPaused, queueNativeChange, stopNative,
    pauseBackground, syncBackgroundSession, reportError]);

  useEffect(() => {
    if (!active || !real || profile !== 'foreground' || tripId === undefined || trackingPaused) return;
    let cancelled = false;
    let subscription: LocationSubscription | undefined;
    const stop = () => {
      cancelled = true;
      subscription?.remove();
      subscription = undefined;
    };
    stopForeground.current = stop;
    const pauseWithError = async (issue: StringKey) => {
      if (cancelled) return;
      blockCapture(tripId);
      reportError(issue);
      await pauseTrip(tripId);
      await refresh();
    };
    const fail = (failure?: unknown) => {
      const issue = localDataFailure(failure) ?? 'trackingError';
      void pauseWithError(issue).catch(() => reportError(issue));
    };
    void (async () => {
      const issue = await trackingPermission('foreground');
      if (cancelled) return;
      if (issue) return pauseWithError(issue);
      await beginForegroundSegment(tripId);
      if (cancelled) return;
      const watchingSince = Date.now();
      const watch = await watchLocation((location) => {
        // En tornar a obrir la pantalla ignorem les posicions anteriors al nou tram.
        if (cancelled || AppState.currentState !== 'active' || location.timestamp < watchingSince) return;
        void recordLocations([location], 'foreground', tripId).catch(fail);
      }, fail);
      if (cancelled) watch.remove();
      else subscription = watch;
    })().catch(fail);
    return stop;
  }, [active, real, profile, tripId, recordingSince, trackingPaused, refresh, blockCapture, reportError]);

  async function prepareBackgroundTrip(id: number) {
    await queueNativeChange(async () => {
      const current = await activeTrip();
      if (current?.id === id && current.pausedAt === null && AppState.currentState === 'active') await syncBackgroundSession(current);
    });
  }

  function requestStop(id: number | null) {
    blockCapture(id);
    // SQLite pot fallar abans que l'ordre nativa acabi. Retornem el resultat sense deixar una promesa rebutjada.
    return Promise.allSettled([queueNativeChange(stopNative)]).then(([result]) => result);
  }

  async function pauseCapture() {
    if (tripId === undefined || !real || blockedTrip.current === tripId) return;
    // La pausa no depèn del botó de desat ni espera que acabi una exportació.
    const [stopped, saved] = await Promise.all([requestStop(tripId), Promise.allSettled([pauseTrip(tripId)])]);
    try { await refresh(); }
    catch (failure) { reportError(localDataFailure(failure) ?? 'databaseError'); }
    for (const result of [stopped, ...saved]) {
      if (result.status === 'rejected') reportError(localDataFailure(result.reason) ?? 'trackingError');
    }
  }

  async function resumeCapture(id: number, nextProfile: TrackingProfile) {
    // Podríem haver aturat el sensor sense poder escriure la pausa, per exemple amb el disc ple.
    if (blockedTrip.current === id) await pauseTrip(id);
    await resumeTrip(id, nextProfile);
    blockCapture(null);
    if (nextProfile !== 'foreground') await prepareBackgroundTrip(id);
  }

  return { trackingPaused, clearCaptureBlock: () => blockCapture(null), stopAfterReadFailure,
    prepareBackgroundTrip, requestStop, pauseCapture, resumeCapture };
}
