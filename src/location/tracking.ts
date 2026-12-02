// Demana permisos i configura el GPS segons el perfil triat i l'estat de l'aplicació.
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { Fix, GpsPower, TrackingProfile } from '../types/exploration';
import { isFreshNativeFix, nativeMilliseconds } from './fixes';
import { nativeCadence, type MotionState, trackingCadence } from './trackingPolicy';

const baseOptions = { accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false };
export const EXPLORATION_TASK = 'terra-uncovered-location';
let visibleSubscription = false;

function hasPrecisePermission(permission: Location.LocationPermissionResponse) {
  // Android en diu «fine» i iOS en diu «full». Tots dos poden donar accés a una ubicació aproximada.
  const preciseAndroid = !permission.android || permission.android.accuracy === 'fine';
  const preciseIos = !permission.ios || permission.ios.accuracy === 'full';
  return permission.granted && preciseAndroid && preciseIos;
}

function hasBackgroundPermission(permission: Location.LocationPermissionResponse) {
  return permission.granted && (!permission.ios || permission.ios.scope === 'always');
}

export async function trackingPermission(profile: TrackingProfile, explain?: () => Promise<boolean>) {
  // Quan el sistema ens desperta en segon pla no tenim cap pantalla per demanar permisos.
  if (!(await Location.hasServicesEnabledAsync())) return 'gpsDisabled';
  let foreground = await Location.getForegroundPermissionsAsync();
  let understood = false;
  if (!foreground.granted && foreground.canAskAgain && explain) {
    if (profile !== 'foreground') {
      understood = await explain();
      if (!understood) return 'backgroundDenied';
    }
    foreground = await Location.requestForegroundPermissionsAsync();
  }
  if (!hasPrecisePermission(foreground)) return 'foregroundDenied';
  if (profile === 'foreground') return null;
  const background = await Location.getBackgroundPermissionsAsync();
  if (hasBackgroundPermission(background)) return null;
  if (!explain || !background.canAskAgain || (!understood && !(await explain()))) return 'backgroundDenied';
  return hasBackgroundPermission(await Location.requestBackgroundPermissionsAsync()) ? null : 'backgroundDenied';
}

function nativeOptions(profile: TrackingProfile, power?: GpsPower, motion: MotionState['mode'] = 'normal') {
  return { ...baseOptions, ...(power ? nativeCadence(profile, power, motion) : trackingCadence[profile]),
    accuracy: power === 'high' && motion !== 'resting' ? Location.Accuracy.BestForNavigation : baseOptions.accuracy };
}

export async function watchLocation(callback: Location.LocationCallback, onError: () => void, power?: GpsPower, motion?: MotionState['mode']) {
  visibleSubscription = true;
  try {
    const subscription = await Location.watchPositionAsync(nativeOptions('foreground', power, motion), callback, onError);
    return { remove() { visibleSubscription = false; subscription.remove(); } };
  } catch (error) { visibleSubscription = false; throw error; }
}

export async function locateForMap(): Promise<{ fix: Fix } | { issue: 'gpsDisabled' | 'foregroundDenied' | 'noPosition' }> {
  // El botó de centrar només llegeix una posició. Les expedicions segueixen un altre camí per desar-la.
  const issue = await trackingPermission('foreground', async () => true);
  if (issue === 'gpsDisabled' || issue === 'foregroundDenied') return { issue };

  const last = await Location.getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 50 });
  const known = last && nativeMilliseconds(last, Platform.OS);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const recording = visibleSubscription || await isBackgroundTrackingRegistered();
    const reading = (known && isFreshNativeFix(known, Date.now(), 30_000) ? known : null) ?? (recording ? null : await Promise.race([
      Location.getCurrentPositionAsync(baseOptions),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 12_000); }),
    ]));
    const location = reading && nativeMilliseconds(reading, Platform.OS);
    if (!location || !isFreshNativeFix(location, Date.now(), 30_000)) return { issue: 'noPosition' };
    const { coords, timestamp } = location;
    return { fix: { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp } };
  } finally {
    clearTimeout(timer);
  }
}

export async function locationDiagnostics() {
  const [provider, inUse, background, registered] = await Promise.all([Location.getProviderStatusAsync(),
    Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync(), isBackgroundTrackingRegistered()]);
  return { enabled: provider.locationServicesEnabled, inUse: hasPrecisePermission(inUse), background: hasBackgroundPermission(background), registered };
}

export async function startBackgroundTracking(profile: Exclude<TrackingProfile, 'foreground'>, body: string,
  power?: GpsPower, motion?: MotionState['mode']) {
  // Android mostra la notificació del servei i iOS pot mostrar l'indicador d'ubicació.
  await Location.startLocationUpdatesAsync(EXPLORATION_TASK, {
    ...nativeOptions(profile, power, motion),
    activityType: Location.ActivityType.OtherNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: 'Terra Uncovered', notificationBody: body, killServiceOnDestroy: false },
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
