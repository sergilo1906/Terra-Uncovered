// Un sol controlador de GPS per procés. SQLite permet reprendre el flux des de la tasca nativa sense React.
import type { LocationSubscription } from 'expo-location';
import { AppState, Platform } from 'react-native';
import { activeTrip, beginForegroundSegment } from '../database/explorationRepository';
import { gpsSnapshot, saveGpsIssue, saveGpsTransition } from '../database/gpsInbox';
import type { GpsPower, TrackingProfile } from '../types/exploration';
import { capturePhase, setCapturePhase } from './captureState';
import { nativeMilliseconds } from './fixes';
import { recordLocations, notifyRecordings, recoverRecordings } from './recordings';
import { adaptationIntervalMs, type MotionState } from './trackingPolicy';
import { isBackgroundTrackingRegistered, startBackgroundTracking, stopBackgroundTracking, trackingPermission, watchLocation } from './tracking';

let commands = Promise.resolve<unknown>(undefined);
let watcher: LocationSubscription | undefined;
let installed: { profile: TrackingProfile; power: GpsPower; notice: string; motion: MotionState['mode'] } | undefined;
let lastAdapted = 0;
let generation = 0;
let stopGeneration = 0;
let visibleStart = 0;
let lastProbe = 0;
let lastRestart = 0;
const staleDeliveryMs = 65_000;

function enqueue<T>(work: () => Promise<T>) {
  const next = commands.then(work);
  commands = next.catch(() => undefined);
  return next;
}

function stopWatcher() {
  generation++;
  watcher?.remove();
  watcher = undefined;
}

export function stopVisibleCapture() {
  if (!watcher) return;
  stopWatcher();
  installed = undefined;
  setCapturePhase('interrupted');
  void saveGpsTransition(false, 'appBackground').catch(() => undefined);
}

export function stopCapture(reason = 'user') {
  stopGeneration++;
  const hadWatcher = !!watcher;
  stopWatcher();
  return enqueue(async () => {
    const active = hadWatcher || installed !== undefined || await isBackgroundTrackingRegistered();
    installed = undefined;
    try {
      await stopBackgroundTracking();
      setCapturePhase(reason === 'user' ? 'paused' : 'interrupted');
      if (active) await saveGpsTransition(false, reason).catch(() => undefined);
    } catch (error) {
      setCapturePhase('recoverable');
      throw error;
    }
  });
}

export function adaptVisibleCapture(notice: string) {
  const now = Date.now();
  if (AppState.currentState !== 'active' || capturePhase() === 'recoverable' || now - lastProbe < 30_000) return;
  lastProbe = now;
  void reconcileCapture(notice).catch(() => undefined);
}

export function reconcileCapture(notification: string, retry = false) {
  const command = stopGeneration;
  return enqueue(async () => {
    if (command !== stopGeneration) return null;
    if (AppState.currentState !== 'active') {
      stopVisibleCapture();
      return null;
    }
    try {
      const [config, trip] = await Promise.all([gpsSnapshot(), activeTrip()]);
      if (command !== stopGeneration || AppState.currentState !== 'active') return null;
      if (config.paused || (trip?.pausedAt != null && !config.automatic) || (!config.automatic && !trip)) {
        stopWatcher();
        installed = undefined;
        await stopBackgroundTracking();
        setCapturePhase(config.paused || trip?.pausedAt != null ? 'paused' : 'unconfigured');
        return null;
      }
      const profile = trip?.profile ?? config.profile;
      const permission = await trackingPermission(profile);
      if (command !== stopGeneration || AppState.currentState !== 'active') return null;
      if (permission) {
        const hadCapture = installed !== undefined || watcher !== undefined || await isBackgroundTrackingRegistered();
        stopWatcher();
        installed = undefined;
        await stopBackgroundTracking();
        setCapturePhase(permission === 'gpsApproximate' ? 'approximate' : permission === 'gpsDisabled' ? 'gpsDisabled' : 'permission');
        await saveGpsIssue(permission);
        if (hadCapture) await saveGpsTransition(false, permission).catch(() => undefined);
        notifyRecordings();
        return permission;
      }
      const current = profile === 'foreground' ? !!watcher : await isBackgroundTrackingRegistered();
      const now = Date.now();
      const motion = config.motion.mode;
      const due = motion !== installed?.motion && now - lastAdapted >= adaptationIntervalMs;
      const lastContact = Math.max(config.last_received ?? 0, config.enabled_at, lastRestart);
      const stalled = lastContact > 0 && now - lastContact > staleDeliveryMs;
      const repair = (retry || stalled || !!config.error) && now - lastRestart >= adaptationIntervalMs;
      const unchanged = current && installed?.profile === profile && installed.power === config.power &&
        installed.notice === notification && !due && !repair;
      if (unchanged) return null;
      if (command !== stopGeneration || AppState.currentState !== 'active') return null;
      setCapturePhase(current || config.error || config.pending ? 'recovering' : 'starting');
      if (profile === 'foreground') {
        if (!watcher) {
          await stopBackgroundTracking();
          if (config.pending) await recoverRecordings(true);
          if (command !== stopGeneration || AppState.currentState !== 'active') return null;
          if (trip) await beginForegroundSegment(trip.id);
          visibleStart = Date.now();
        }
        if (command !== stopGeneration || AppState.currentState !== 'active') return null;
        stopWatcher();
        const started = generation;
        const failed = () => {
          if (generation !== started || command !== stopGeneration) return;
          setCapturePhase('recoverable');
          void saveGpsIssue('trackingError').then(() => notifyRecordings()).catch(() => undefined);
        };
        const subscription = await watchLocation((location) => {
          const sample = nativeMilliseconds(location, Platform.OS);
          if (generation !== started || command !== stopGeneration || AppState.currentState !== 'active' || sample.timestamp < visibleStart) return;
          void recordLocations([sample], 'foreground').then((accepted) => {
            if (accepted && generation === started && command === stopGeneration && watcher && capturePhase() === 'recoverable') {
              setCapturePhase('foreground');
            }
          }).catch(() => {
            if (generation !== started || command !== stopGeneration) return;
            // Una fallada de disc és diferent d'una pèrdua temporal de senyal. La cua confirmada continuarà a SQLite.
            void stopCapture('trackingError').catch(() => undefined).then(async () => {
              setCapturePhase('recoverable');
              await saveGpsIssue('trackingError').catch(() => undefined);
              notifyRecordings();
            });
          });
        }, failed, config.power, motion);
        if (command !== stopGeneration || AppState.currentState !== 'active' || generation !== started) {
          subscription.remove();
          setCapturePhase('interrupted');
          return null;
        }
        watcher = subscription;
      } else {
        stopWatcher();
        // Expo només pot iniciar el servei Android des de primer pla. En segon pla mantenim la petició instal·lada.
        await startBackgroundTracking(profile, notification, config.power, motion);
        if (command !== stopGeneration) return null;
        if (!await isBackgroundTrackingRegistered()) throw new Error('Location task was not registered.');
      }
      installed = { profile, power: config.power, notice: notification, motion };
      lastAdapted = now;
      if (repair || !current) lastRestart = now;
      setCapturePhase(profile === 'foreground' ? 'foreground' : 'background');
      if (!current || repair || config.error) await saveGpsTransition(true).catch(() => undefined);
      await saveGpsIssue(null);
      return null;
    } catch {
      if (command !== stopGeneration) return null;
      setCapturePhase('recoverable');
      await saveGpsIssue('trackingError').catch(() => undefined);
      notifyRecordings();
      return 'trackingError' as const;
    }
  });
}

export function adaptRegisteredIosCapture() {
  // En repòs podem espaiar el lliurament a JS. No instal·lem una captura nova des de segon pla.
  const previous = installed;
  const command = stopGeneration;
  if (Platform.OS !== 'ios' || AppState.currentState !== 'background' || !previous || previous.profile === 'foreground' ||
    Date.now() - lastAdapted < adaptationIntervalMs) return Promise.resolve();
  return enqueue(async () => {
    if (command !== stopGeneration || installed !== previous || AppState.currentState !== 'background') return;
    const [config, trip] = await Promise.all([gpsSnapshot(), activeTrip()]);
    const profile = trip?.profile ?? config.profile;
    if (profile === 'foreground' || config.paused || (trip?.pausedAt != null && !config.automatic) || (!config.automatic && !trip) ||
      config.motion.mode === previous.motion || await trackingPermission(profile) || !await isBackgroundTrackingRegistered() ||
      command !== stopGeneration || AppState.currentState !== 'background') return;
    lastAdapted = Date.now();
    await startBackgroundTracking(profile, previous.notice, config.power, config.motion.mode);
    installed = { profile, notice: previous.notice, power: config.power, motion: config.motion.mode };
  });
}
