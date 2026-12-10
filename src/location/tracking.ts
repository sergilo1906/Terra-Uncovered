// Demana permisos i configura el GPS segons el perfil triat i l'estat de l'aplicació.
import * as Location from 'expo-location';
import type { GpsPower, TrackingProfile } from '../types/exploration';
import { nativeCadence, type MotionState, trackingCadence } from './trackingPolicy';

const baseOptions = { accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false };
export const EXPLORATION_TASK = 'terra-uncovered-location';
let foregroundRequest: Promise<Location.LocationPermissionResponse> | undefined;

function requestForeground() {
  // El mapa i l'activació de l'exploració poden coincidir amb el mateix diàleg del sistema.
  foregroundRequest ??= Location.requestForegroundPermissionsAsync().finally(() => { foregroundRequest = undefined; });
  return foregroundRequest;
}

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
    foreground = await requestForeground();
  }
  if (!foreground.granted) return 'foregroundDenied';
  if (!hasPrecisePermission(foreground)) return 'gpsApproximate';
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
  return Location.watchPositionAsync(nativeOptions('foreground', power, motion), callback, onError);
}

export async function mapPermission(ask: boolean) {
  if (!await Location.hasServicesEnabledAsync()) return 'gpsDisabled';
  let permission = await Location.getForegroundPermissionsAsync();
  if (ask && !permission.granted && permission.canAskAgain) permission = await requestForeground();
  if (!permission.granted) return permission.status === 'undetermined' && permission.canAskAgain ? 'permissionRequired' : 'foregroundDenied';
  return hasPrecisePermission(permission) ? 'precise' : 'approximate';
}

export function lastMapLocation(maxAge: number) {
  return Location.getLastKnownPositionAsync({ maxAge });
}

export function watchMapLocation(precise: boolean, callback: Location.LocationCallback, onError: () => void) {
  // Aquesta lectura breu només mou l'indicador. Mai passa per la cua d'exploració.
  return Location.watchPositionAsync({ ...baseOptions, timeInterval: 1_000, distanceInterval: 0,
    accuracy: precise ? baseOptions.accuracy : Location.Accuracy.Balanced }, callback, onError);
}

export async function locationDiagnostics() {
  const [provider, inUse, background, registered] = await Promise.all([Location.getProviderStatusAsync(),
    Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync(), isBackgroundTrackingRegistered()]);
  return { enabled: provider.locationServicesEnabled, inUse: inUse.granted, precise: hasPrecisePermission(inUse),
    background: hasBackgroundPermission(background), registered };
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
