// Prova les decisions de permisos i el perfil que rep el GPS natiu d'Expo.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { markBackgroundTaskError } from '../src/database/explorationRepository';
import '../src/location/backgroundTask';
import { physicalFixes } from '../src/location/fixes';
import { recordLocations } from '../src/location/recordings';
import { startBackgroundTracking, trackingPermission, watchLocation } from '../src/location/tracking';
import { type MotionState, observeMotion, trackingCadence } from '../src/location/trackingPolicy';

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('../src/database/explorationRepository', () => ({ markBackgroundTaskError: jest.fn() }));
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

beforeEach(() => {
  jest.resetAllMocks();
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
  expect(markBackgroundTaskError).toHaveBeenCalledWith(true);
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
