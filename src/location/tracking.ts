// Demana permisos i configura el GPS segons el perfil triat i l'estat de l'aplicació.
import * as Location from 'expo-location';
import type { Fix, TrackingProfile } from '../types/exploration';
import { EXPLORATION_TASK } from './backgroundTask';

const profiles = {
  foreground: { distanceInterval: 8, timeInterval: 2_000 },
  background: { distanceInterval: 12, timeInterval: 4_000 },
  battery: { distanceInterval: 25, timeInterval: 10_000, deferredUpdatesDistance: 45, deferredUpdatesInterval: 15_000 },
} satisfies Record<TrackingProfile, Location.LocationTaskOptions>;

const baseOptions = { accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false };

function hasPrecisePermission(permission: Location.LocationPermissionResponse) {
  const preciseAndroid = !permission.android || permission.android.accuracy === 'fine';
  const preciseIos = !permission.ios || permission.ios.accuracy === 'full';
  return permission.granted && preciseAndroid && preciseIos;
}

function hasBackgroundPermission(permission: Location.LocationPermissionResponse) {
  return permission.granted && (!permission.ios || permission.ios.scope === 'always');
}

export async function trackingPermission(profile: TrackingProfile, explain?: () => Promise<boolean>) {
  if (!(await Location.hasServicesEnabledAsync())) return 'gpsDisabled';
  let foreground = await Location.getForegroundPermissionsAsync();
  if (!foreground.granted && foreground.canAskAgain && explain) foreground = await Location.requestForegroundPermissionsAsync();
  if (!hasPrecisePermission(foreground)) return 'foregroundDenied';
  if (profile === 'foreground') return null;
  const background = await Location.getBackgroundPermissionsAsync();
  if (hasBackgroundPermission(background)) return null;
  if (!explain || !background.canAskAgain || !(await explain())) return 'backgroundDenied';
  return hasBackgroundPermission(await Location.requestBackgroundPermissionsAsync()) ? null : 'backgroundDenied';
}

export function watchLocation(callback: Location.LocationCallback, onError: () => void) {
  return Location.watchPositionAsync({ ...baseOptions, ...profiles.foreground }, callback, onError);
}

export async function locateForMap(): Promise<{ fix: Fix } | { issue: 'gpsDisabled' | 'foregroundDenied' | 'noPosition' }> {
  const issue = await trackingPermission('foreground', async () => true);
  if (issue === 'gpsDisabled' || issue === 'foregroundDenied') return { issue };

  const known = await Location.getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 75 });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const location = known ?? await Promise.race([
      Location.getCurrentPositionAsync(baseOptions),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 12_000); }),
    ]);
    if (!location) return { issue: 'noPosition' };
    const { coords, timestamp } = location;
    return { fix: { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp } };
  } finally {
    clearTimeout(timer);
  }
}

export async function startBackgroundTracking(profile: Exclude<TrackingProfile, 'foreground'>, body: string) {
  await Location.startLocationUpdatesAsync(EXPLORATION_TASK, {
    ...baseOptions, ...profiles[profile],
    activityType: Location.ActivityType.OtherNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: 'Terra Uncovered', notificationBody: body, killServiceOnDestroy: true },
  });
}

export async function stopBackgroundTracking() {
  if (await isBackgroundTrackingRegistered()) {
    await Location.stopLocationUpdatesAsync(EXPLORATION_TASK);
  }
}

export function isBackgroundTrackingRegistered() {
  return Location.hasStartedLocationUpdatesAsync(EXPLORATION_TASK);
}
