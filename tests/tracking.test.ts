// Prova les decisions de permisos i el perfil que rep el GPS natiu d'Expo.
import * as Location from 'expo-location';
import { startBackgroundTracking, trackingPermission, watchLocation } from '../src/location/tracking';

jest.mock('../src/location/backgroundTask', () => ({ EXPLORATION_TASK: 'terra-uncovered-location' }));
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
}));

const denied = { granted: false, canAskAgain: true, status: 'denied', expires: 'never' } as const;
const precise = { granted: true, canAskAgain: true, status: 'granted', expires: 'never', android: { accuracy: 'fine' } } as const;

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

test('passes the expected intervals to the foreground watcher and the two background profiles', async () => {
  const position = jest.fn();
  const onError = jest.fn();
  await watchLocation(position, onError);
  expect(Location.watchPositionAsync).toHaveBeenCalledWith(expect.objectContaining({ distanceInterval: 8, timeInterval: 2_000 }), position, onError);
  await startBackgroundTracking('background', 'Terra');
  await startBackgroundTracking('battery', 'Terra');
  expect(Location.startLocationUpdatesAsync).toHaveBeenNthCalledWith(1, 'terra-uncovered-location', expect.objectContaining({
    distanceInterval: 12, timeInterval: 4_000, foregroundService: expect.objectContaining({ notificationBody: 'Terra' }),
  }));
  expect(Location.startLocationUpdatesAsync).toHaveBeenNthCalledWith(2, 'terra-uncovered-location', expect.objectContaining({
    distanceInterval: 25, timeInterval: 10_000, deferredUpdatesDistance: 45, deferredUpdatesInterval: 15_000,
  }));
});
