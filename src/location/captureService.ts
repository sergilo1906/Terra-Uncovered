// Un sol controlador de GPS per procés. SQLite permet reprendre el flux des de la tasca nativa sense React.
import type { LocationSubscription } from 'expo-location';
import { AppState } from 'react-native';
import { activeTrip, beginForegroundSegment } from '../database/explorationRepository';
import { gpsSnapshot, saveGpsIssue } from '../database/gpsInbox';
import { recordLocations, notifyRecordings, recoverRecordings } from './recordings';
import { adaptationIntervalMs } from './trackingPolicy';
import { isBackgroundTrackingRegistered, startBackgroundTracking, stopBackgroundTracking, trackingPermission, watchLocation } from './tracking';

let commands = Promise.resolve<unknown>(undefined);
let watcher: LocationSubscription | undefined;
let installed = '';
let appliedMotion = 'normal';
let lastAdapted = 0;
let generation = 0;
let visibleStart = 0;
let lastProbe = 0;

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
  installed = '';
}

export function stopCapture() {
  stopVisibleCapture();
  return enqueue(async () => {
    stopWatcher();
    installed = '';
    await stopBackgroundTracking();
  });
}

export function adaptVisibleCapture(notice: string) {
  const now = Date.now();
  if (AppState.currentState !== 'active' || now - lastProbe < 30_000) return;
  lastProbe = now;
  void reconcileCapture(notice).catch(() => undefined);
}

export function reconcileCapture(notification: string) {
  return enqueue(async () => {
    if (AppState.currentState !== 'active') {
      stopVisibleCapture();
      return null;
    }
    const [config, trip] = await Promise.all([gpsSnapshot(), activeTrip()]);
    if (config.paused || trip?.pausedAt != null || (!config.automatic && !trip)) {
      stopWatcher();
      installed = '';
      await stopBackgroundTracking();
      return null;
    }
    const profile = trip?.profile ?? config.profile;
    const permission = await trackingPermission(profile);
    if (AppState.currentState !== 'active') return null;
    if (permission) {
      stopWatcher();
      installed = '';
      await stopBackgroundTracking();
      await saveGpsIssue(permission);
      return permission;
    }
    const key = `${profile}:${config.power}:${notification}`;
    const current = profile === 'foreground' ? !!watcher : await isBackgroundTrackingRegistered();
    const motion = config.motion.mode;
    const due = motion !== appliedMotion && Date.now() - lastAdapted >= adaptationIntervalMs;
    if (current && installed === key && !due) return null;
    if (AppState.currentState !== 'active') return null;
    try {
      if (profile === 'foreground') {
        if (!watcher) {
          await stopBackgroundTracking();
          await recoverRecordings(true);
          if (trip) await beginForegroundSegment(trip.id);
          visibleStart = Date.now();
        }
        stopWatcher();
        const started = generation;
        const failed = () => {
          void saveGpsIssue('trackingError').then(() => notifyRecordings()).catch(() => undefined);
        };
        watcher = await watchLocation((location) => {
          if (generation !== started || AppState.currentState !== 'active' || location.timestamp < visibleStart) return;
          void recordLocations([location], 'foreground').catch(failed);
        }, failed, config.power, motion);
        if (AppState.currentState !== 'active' || generation !== started) stopWatcher();
      } else {
        stopWatcher();
        // Expo només pot iniciar el servei Android des de primer pla. En segon pla mantenim la petició instal·lada.
        await startBackgroundTracking(profile, notification, config.power, motion);
      }
      installed = key;
      appliedMotion = motion;
      lastAdapted = Date.now();
      await saveGpsIssue(null);
      return null;
    } catch {
      await saveGpsIssue('trackingError');
      return 'trackingError' as const;
    }
  });
}
