// Prova el calendari i el clauer sense crear fitxers amb dades personals.
import * as SecureStore from 'expo-secure-store';
import { backupStatus, configureBackupFrequency, refreshBackupStatus, scheduledBackupDue, showScheduledKey } from '../src/services/backupSchedule';

jest.mock('expo-file-system', () => ({ Directory: class { exists = false; }, Paths: { document: 'qa' } }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('../src/services/localBackup', () => ({}));
jest.mock('../src/services/backupCipher', () => ({
  newRecoveryKey: async () => 'abcdef01-abcdef01-abcdef01-abcdef01-abcdef01-abcdef01-abcdef01-abcdef01',
  normalizeRecoveryKey: (key: string) => key.length === 71 ? key : null,
}));

test('keeps the existing recovery key accessible in manual mode and rejects an invalid saved date', async () => {
  const values = new Map<string, string>([['terra.backup.manualDate', 'Infinity']]);
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (id) => values.get(id) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (id, value) => { values.set(id, value); });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (id) => { values.delete(id); });
  const consent = jest.fn(async (key?: string) => key ?? null);
  await configureBackupFrequency('weekly', consent);
  const original = consent.mock.calls[0][0];
  await configureBackupFrequency('monthly', consent);
  await configureBackupFrequency('manual', consent);
  await refreshBackupStatus();
  expect(backupStatus()).toMatchObject({ frequency: 'manual', hasKey: true, last: undefined });
  expect(consent).toHaveBeenCalledTimes(1);
  await showScheduledKey(consent);
  expect(consent).toHaveBeenLastCalledWith(original);
});

test('uses the last day of a short month and gives a new schedule a single initial due state', () => {
  const january = +new Date(2028, 0, 31, 12);
  const next = +new Date(2028, 1, 29, 12);
  expect(scheduledBackupDue('monthly', january, next - 1)).toBe(false);
  expect(scheduledBackupDue('monthly', january, next)).toBe(true);
  expect(scheduledBackupDue('manual', undefined, january)).toBe(false);
  expect(scheduledBackupDue('weekly', undefined, january)).toBe(true);
  expect(scheduledBackupDue('weekly', january, january + 7 * 86_400_000 - 1)).toBe(false);
  expect(scheduledBackupDue('weekly', january, january + 7 * 86_400_000)).toBe(true);
});
