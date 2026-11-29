// Demana permisos i configura el GPS segons el perfil triat i l'estat de l'aplicació.
import * as Location from 'expo-location';
import type { Fix, TrackingProfile } from '../types/exploration';
import { isFreshNativeFix } from './fixes';
import { fastCadence, type MotionState, observeMotion, restingCadence, trackingCadence } from './trackingPolicy';

const baseOptions = { accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false };
export const EXPLORATION_TASK = 'terra-uncovered-location';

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

export async function watchLocation(callback: Location.LocationCallback, onError: () => void): Promise<Location.LocationSubscription> {
  let motion: MotionState = { mode: 'normal' };
  let applied = motion.mode;
  let changing = false;
  let stopped = false;
  let lastChange = -Infinity;
  let subscription = await Location.watchPositionAsync({ ...baseOptions, ...trackingCadence.foreground }, receive, onError);

  function receive(location: Location.LocationObject) {
    if (stopped) return;
    callback(location);
    if (!isFreshNativeFix(location, Date.now(), 15_000)) return;
    const { latitude, longitude, speed, accuracy } = location.coords;
    motion = observeMotion(motion, { latitude, longitude, speed, accuracy, timestamp: location.timestamp });
    if (!changing && motion.mode !== applied && location.timestamp - lastChange >= 12_000) void changeCadence();
  }

  async function changeCadence() {
    changing = true;
    lastChange = motion.last?.timestamp ?? Date.now();
    const requested = motion.mode;
    const cadence = requested === 'fast' ? fastCadence : requested === 'resting' ? restingCadence : trackingCadence.foreground;
    let installed = false;
    try {
      // Mantenim el GPS anterior fins que el nou observador estigui llest.
      const replacement = await Location.watchPositionAsync({ ...baseOptions, ...cadence }, receive, () => {
        if (installed && !stopped) onError();
      });
      if (stopped) replacement.remove();
      else {
        subscription.remove();
        subscription = replacement;
        installed = true;
        applied = requested;
      }
    } catch {
      // Si el canvi de cadència falla, la subscripció anterior continua cobrint el recorregut.
    } finally { changing = false; }
  }

  return { remove() { stopped = true; subscription.remove(); } };
}

export async function locateForMap(): Promise<{ fix: Fix } | { issue: 'gpsDisabled' | 'foregroundDenied' | 'noPosition' }> {
  // El botó de centrar només llegeix una posició. Les expedicions segueixen un altre camí per desar-la.
  const issue = await trackingPermission('foreground', async () => true);
  if (issue === 'gpsDisabled' || issue === 'foregroundDenied') return { issue };

  const known = await Location.getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 50 });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const location = (known && isFreshNativeFix(known, Date.now(), 30_000) ? known : null) ?? await Promise.race([
      Location.getCurrentPositionAsync(baseOptions),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 12_000); }),
    ]);
    if (!location || !isFreshNativeFix(location, Date.now(), 30_000)) return { issue: 'noPosition' };
    const { coords, timestamp } = location;
    return { fix: { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp } };
  } finally {
    clearTimeout(timer);
  }
}

export async function startBackgroundTracking(profile: Exclude<TrackingProfile, 'foreground'>, body: string) {
  // Android mostra la notificació del servei i iOS pot mostrar l'indicador d'ubicació.
  await Location.startLocationUpdatesAsync(EXPLORATION_TASK, {
    ...baseOptions, ...trackingCadence[profile],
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
