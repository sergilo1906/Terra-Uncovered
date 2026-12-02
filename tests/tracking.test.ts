// Prova les decisions de permisos i el perfil que rep el GPS natiu d'Expo.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { markBackgroundTaskError } from '../src/database/explorationRepository';
import { saveGpsIssue } from '../src/database/gpsInbox';
import '../src/location/backgroundTask';
import { nativeMilliseconds, physicalFixes, receivedFixes } from '../src/location/fixes';
import { sendGpsNotice } from '../src/location/gpsNotices';
import { recordLocations } from '../src/location/recordings';
import { startBackgroundTracking, trackingPermission, watchLocation } from '../src/location/tracking';
import { type MotionState, nativeCadence, observeMotion, trackingCadence, travelEvidence } from '../src/location/trackingPolicy';
import { trackingState } from '../src/location/status';

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('../src/database/explorationRepository', () => ({ markBackgroundTaskError: jest.fn() }));
jest.mock('../src/database/gpsInbox', () => ({ saveGpsIssue: jest.fn() }));
jest.mock('../src/location/gpsNotices', () => ({ sendGpsNotice: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/location/recordings', () => ({ notifyRecordings: jest.fn(), recordLocations: jest.fn() }));
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  ActivityType: { OtherNavigation: 4 },
  hasServicesEnabledAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  hasStartedLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
}));

const denied = { granted: false, canAskAgain: true, status: 'denied', expires: 'never' } as const;
const precise = { granted: true, canAskAgain: true, status: 'granted', expires: 'never', android: { accuracy: 'fine' } } as const;
const backgroundTask = jest.mocked(TaskManager.defineTask).mock.calls[0][1];

test('filters stale, future-dated and mocked native observations before recording', () => {
  const now = 100_000;
  const position = (timestamp: number, mocked = false) => ({ timestamp, mocked,
    coords: { latitude: 28, longitude: -15, accuracy: 6 } } as Location.LocationObject);
  const batch = [position(now - 95_000), position(now - 40_000), position(now - 5_000), position(now, true), position(now + 9_000)];
  expect(physicalFixes(batch, 'foreground', now).map(({ timestamp }) => timestamp)).toEqual([95_000]);
  expect(physicalFixes(batch, 'background', now).map(({ timestamp }) => timestamp)).toEqual([60_000, 95_000]);
});

test('keeps the most accurate usable observation among duplicates, regardless of delivery order', () => {
  const now = 100_000;
  const point = (accuracy: number, latitude = 28) => ({ timestamp: now,
    coords: { latitude, longitude: -15, accuracy } } as Location.LocationObject);
  const batch = [point(30), point(12), point(5), point(1, 91), point(60)];
  for (const order of [batch, [...batch].reverse()]) {
    expect(receivedFixes(order, 'background', now)).toMatchObject([{ timestamp: now, accuracy: 5, latitude: 28 }]);
  }
  // Una lectura imprecisa sola continua disponible per informar de l'estat del receptor.
  expect(receivedFixes([point(60)], 'background', now)).toMatchObject([{ accuracy: 60 }]);
});

test('rejects invalid native timestamps before sorting or persistence', () => {
  const point = (timestamp: number) => ({ timestamp,
    coords: { latitude: 28, longitude: -15, accuracy: 5 } } as Location.LocationObject);
  expect(receivedFixes([point(-1), point(1.5), point(NaN), point(Infinity), point(0)], 'foreground', 1000))
    .toMatchObject([{ timestamp: 0 }]);
});

test('normalizes the fractional epoch from iOS without accepting invalid timestamps', () => {
  const timestamp = 1_798_000_000_000;
  const point = { timestamp: timestamp + .75, coords: { latitude: 28, longitude: -15, accuracy: 5 } } as Location.LocationObject;
  expect(receivedFixes([nativeMilliseconds(point, 'ios')], 'background', timestamp)).toMatchObject([{ timestamp }]);
  expect(receivedFixes([nativeMilliseconds(point, 'android')], 'background', timestamp)).toEqual([]);
  for (const invalid of [-.25, NaN, Infinity, Number.MAX_SAFE_INTEGER + 2]) {
    expect(receivedFixes([nativeMilliseconds({ ...point, timestamp: invalid }, 'ios')], 'background', timestamp)).toEqual([]);
  }
});

test('discards a high-altitude flight while keeping a similarly fast ground sample', () => {
  const ground = { latitude: 41, longitude: 2, altitude: 320, altitudeAccuracy: 15, accuracy: 5, speed: 82, heading: 5 };
  const now = 100_000;
  const locations = [{ coords: ground, timestamp: now }, { coords: { ...ground, altitude: 9_500 }, timestamp: now + 1 }];
  expect(physicalFixes(locations, 'background', now).map(({ altitude }) => altitude)).toEqual([320]);
});

test('orders delayed native batches, ignores duplicates and rejects orphaned old readings', () => {
  const now = 500_000;
  const fix = (age: number) => ({ timestamp: now - age,
    coords: { latitude: 28, longitude: -15, accuracy: 6 } } as Location.LocationObject);
  const fixes = [fix(80_000), fix(120_000), fix(140_000), fix(100_000), fix(100_000), fix(280_000)];
  expect(physicalFixes(fixes, 'background', now).map(({ timestamp }) => now - timestamp)).toEqual([140_000, 120_000, 100_000, 80_000]);
  expect(physicalFixes([fix(120_000)], 'background', now)).toEqual([]);
  const poor = { ...fix(80_000), coords: { ...fix(80_000).coords, accuracy: 80 } };
  expect(receivedFixes([fix(100_000), poor], 'background', now)).toMatchObject([{ accuracy: 80 }]);
  for (const power of ['high', 'balanced', 'saving'] as const) {
    expect(nativeCadence('background', power, 'resting').timeInterval).toBeLessThan(27_000);
  }
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(saveGpsIssue).mockResolvedValue({ changes: 1, lastInsertRowId: 0 });
  jest.mocked(sendGpsNotice).mockResolvedValue(undefined);
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(true);
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(precise as Location.LocationPermissionResponse);
});

test('does not prompt at startup and reports a refusal after an explicit request', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(denied as Location.LocationPermissionResponse);
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(denied as Location.LocationPermissionResponse);
  expect(await trackingPermission('foreground')).toBe('foregroundDenied');
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(await trackingPermission('foreground', async () => true)).toBe('foregroundDenied');
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
});

test('rejects coarse Android and reduced iOS accuracy, and detects disabled GPS', async () => {
  const getPermission = jest.mocked(Location.getForegroundPermissionsAsync);
  getPermission.mockResolvedValueOnce({ ...precise, android: { accuracy: 'coarse' } } as Location.LocationPermissionResponse);
  getPermission.mockResolvedValueOnce({ ...precise, android: undefined, ios: { scope: 'whenInUse', accuracy: 'reduced' } } as Location.LocationPermissionResponse);
  expect(await trackingPermission('foreground')).toBe('foregroundDenied');
  expect(await trackingPermission('foreground')).toBe('foregroundDenied');
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(false);
  expect(await trackingPermission('foreground')).toBe('gpsDisabled');
});

test('requests background permission only when accepted and requires Always on iOS', async () => {
  const foreground = { ...precise, android: undefined, ios: { scope: 'whenInUse', accuracy: 'full' } } as Location.LocationPermissionResponse;
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(foreground);
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(foreground);
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockResolvedValue(foreground);
  expect(await trackingPermission('background', async () => false)).toBe('backgroundDenied');
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  expect(await trackingPermission('background', async () => true)).toBe('backgroundDenied');
  jest.mocked(Location.requestBackgroundPermissionsAsync)
    .mockResolvedValue({ ...foreground, ios: { scope: 'always', accuracy: 'full' } } as Location.LocationPermissionResponse);
  expect(await trackingPermission('background', async () => true)).toBeNull();
});

test('shows the background disclosure before requesting either permission on a first expedition', async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(denied as Location.LocationPermissionResponse);
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(denied as Location.LocationPermissionResponse);
  const calls: string[] = [];
  jest.mocked(Location.requestForegroundPermissionsAsync).mockImplementation(async () => {
    calls.push('foreground');
    return precise as Location.LocationPermissionResponse;
  });
  jest.mocked(Location.requestBackgroundPermissionsAsync).mockImplementation(async () => {
    calls.push('background');
    return precise as Location.LocationPermissionResponse;
  });
  expect(await trackingPermission('battery', async () => false)).toBe('backgroundDenied');
  expect(calls).toEqual([]);
  expect(await trackingPermission('battery', async () => { calls.push('disclosure'); return true; })).toBeNull();
  expect(calls).toEqual(['disclosure', 'foreground', 'background']);
});

test('a revoked background permission ends native capture before recording the delivered fix', async () => {
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(denied as Location.LocationPermissionResponse);
  jest.mocked(Location.hasStartedLocationUpdatesAsync).mockResolvedValue(true);
  await backgroundTask({ data: { locations: [{ timestamp: 1 }] }, error: null, executionInfo: { eventId: 'test', taskName: 'test' } });
  expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith('terra-uncovered-location');
  expect(markBackgroundTaskError).toHaveBeenCalledWith();
  expect(saveGpsIssue).toHaveBeenCalledWith('backgroundDenied');
  expect(recordLocations).not.toHaveBeenCalled();
});

test('stops native capture if a background write and its recovery both fail', async () => {
  jest.mocked(Location.getBackgroundPermissionsAsync).mockResolvedValue(precise as Location.LocationPermissionResponse);
  jest.mocked(Location.hasStartedLocationUpdatesAsync).mockResolvedValue(true);
  jest.mocked(recordLocations).mockRejectedValue(new Error('database or disk is full'));
  jest.mocked(markBackgroundTaskError).mockRejectedValue(new Error('database or disk is full'));
  await expect(backgroundTask({ data: { locations: [{ timestamp: 1 }] }, error: null,
    executionInfo: { eventId: 'test', taskName: 'test' } })).resolves.toBeUndefined();
  expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith('terra-uncovered-location');
});

test('passes the expected intervals to the foreground watcher and the two background profiles', async () => {
  const position = jest.fn();
  const onError = jest.fn();
  jest.mocked(Location.watchPositionAsync).mockResolvedValue({ remove: jest.fn() });
  await watchLocation(position, onError);
  expect(Location.watchPositionAsync).toHaveBeenCalledWith(expect.objectContaining(trackingCadence.foreground), expect.any(Function), onError);
  await startBackgroundTracking('background', 'Terra');
  await startBackgroundTracking('battery', 'Terra');
  expect(Location.startLocationUpdatesAsync).toHaveBeenNthCalledWith(1, 'terra-uncovered-location', expect.objectContaining({
    ...trackingCadence.background, foregroundService: expect.objectContaining({ notificationBody: 'Terra' }),
  }));
  expect(Location.startLocationUpdatesAsync).toHaveBeenNthCalledWith(2, 'terra-uncovered-location', expect.objectContaining({
    ...trackingCadence.battery,
  }));
});

test('waits for sustained rest and fast motion and recovers from a GPS interruption', () => {
  let state: MotionState = { mode: 'normal' };
  const sample = { latitude: 28, longitude: -15, accuracy: 4, speed: 0, timestamp: 1000 };
  for (let i = 0; i < 23; i++) state = observeMotion(state, { ...sample, timestamp: 1_000 + i * 2_000 });
  expect(state.mode).toBe('resting');
  expect(observeMotion(state, { ...sample, timestamp: 46_000, accuracy: 100, speed: 30 })).toBe(state);
  for (let i = 0; i < 4; i++) state = observeMotion(state, { ...sample, timestamp: 46_000 + 2_000 * i, speed: 13 });
  expect(state.mode).toBe('fast');
  expect(observeMotion(state, { ...sample, timestamp: 90_000 }).mode).toBe('normal');
});

test('keeps the nominal driving cadence below the interpolation distance at motorway speeds', () => {
  const speed = 130 / 3.6;
  for (const profile of Object.values(trackingCadence)) expect(speed * profile.timeInterval / 1000).toBeLessThan(150);
});

test('keeps corroborated rest through scheduling jitter without carrying motion across a gap', () => {
  const point = { latitude: 28, longitude: -15, accuracy: 4, speed: 0, timestamp: 1000 };
  let state: MotionState = { mode: 'normal', last: point };
  for (const time of [22_000, 45_000, 69_000]) state = observeMotion(state, { ...point, timestamp: time });
  expect(state).toMatchObject({ mode: 'resting', activity: 'stationary', quietSince: 1000 });
  expect(observeMotion(state, { ...point, timestamp: 91_000, longitude: -14.999, speed: 5 })).toMatchObject({ mode: 'normal' });
  expect(observeMotion(state, { ...point, timestamp: 97_000 })).toMatchObject({ mode: 'normal' });
  expect(travelEvidence({ mode: 'normal' }, { ...point, altitude: Infinity, altitudeAccuracy: 5, speed: Infinity }).flight).toBe(false);
});

test('accumulates evidence of slow walking without relying on native speed', () => {
  const start = { latitude: 0, longitude: 0, accuracy: 5, speed: null, timestamp: 1000 };
  let state: MotionState = { mode: 'resting', last: start, quietAnchor: start, quietSince: 1000 };
  for (let i = 1; i <= 9; i++) state = observeMotion(state, { ...start, longitude: i * 2 / 111_195, timestamp: 1000 + i * 5_000 });
  expect(state).toMatchObject({ mode: 'normal', activity: 'walking' });
});

test('does not interpret alternating GPS drift around a corroborated stationary anchor as walking', () => {
  const origin = { latitude: 0, longitude: 0, accuracy: 8, speed: 0, timestamp: 1000 };
  let state: MotionState = { mode: 'normal', last: origin };
  for (let i = 1; i <= 30; i++) state = observeMotion(state, {
    ...origin, longitude: (i % 2 ? 11 : -11) / 111_195, timestamp: 1000 + i * 3_000,
  });
  expect(state).toMatchObject({ mode: 'resting', activity: 'stationary', quietSince: 1000 });
});

test.each([[1.5, 'walking'], [5, 'cycling'], [17, 'vehicle'], [79, 'rail']] as const)(
  'requires repeated observations to classify %.1f m/s as %s', (speed, activity) => {
    const ground = { latitude: 0, longitude: 0, accuracy: 5, altitude: 90, altitudeAccuracy: 10, speed, timestamp: 1 };
    let state = travelEvidence({ mode: 'normal' }, ground).motion;
    expect(state.activity).toBeUndefined();
    for (let i = 1; i <= 4; i++) state = travelEvidence(state, { ...ground, timestamp: 4_000 * i + 1, longitude: speed * i * 4 / 111_195 }).motion;
    expect(state.activity).toBe(activity);
    expect(nativeCadence('background', 'high', 'normal').timeInterval).toBeLessThan(nativeCadence('background', 'balanced', 'normal').timeInterval);
    expect(nativeCadence('background', 'saving', 'resting').timeInterval).toBeGreaterThan(nativeCadence('background', 'saving', 'fast').timeInterval);
  },
);

test('tracking diagnostics distinguish a recent fix from a pending or stale native registration', () => {
  const snapshot: NonNullable<Parameters<typeof trackingState>[0]> = { enabled_at: 1, last_valid: 1000, last_processed: 1000,
    last_received: 1000, error: null, accuracy: 5, idle_since: null, paused: 0, pending: 0,
    motion: { mode: 'normal' }, profile: 'background', power: 'balanced', automatic: true };
  expect(trackingState(snapshot, true, false, 2_000)).toBe('recent');
  expect(trackingState({ ...snapshot, idle_since: 1_500 }, true, false, 2_000)).toBe('idle');
  expect(trackingState({ ...snapshot, motion: { mode: 'resting' } }, true, false, 2_000)).toBe('low');
  expect(trackingState(snapshot, true, false, 80_000)).toBe('stopped');
  expect(trackingState({ ...snapshot, pending: 12 }, true, false, 80_000)).toBe('pending');
  expect(trackingState({ ...snapshot, error: 'backgroundDenied' }, true, false, 2_000)).toBe('permission');
  expect(trackingState(snapshot, true, true, 2_000)).toBe('paused');
  expect(trackingState(snapshot, false, false, 2_000)).toBe('off');
});
