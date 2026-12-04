// Desa la clau al clauer del dispositiu i executa les còpies pendents quan l'app està activa.
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { normalizeRecoveryKey, newRecoveryKey } from './backupCipher';
import { exportScheduledFile, writeScheduledBackup, type RequestBackupKey } from './localBackup';

export type BackupFrequency = 'manual' | 'weekly' | 'monthly';
type Schedule = { frequency: BackupFrequency; key?: string };
export type BackupStatus = { frequency: BackupFrequency; last?: number; local?: number; hasKey: boolean; working: boolean; failed: boolean };
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const scheduleId = 'terra.backup.schedule';
const manualDate = 'terra.backup.manualDate';
const directory = new Directory(Paths.document, 'terra-backups');
const listeners = new Set<() => void>();
let status: BackupStatus = { frequency: 'manual', hasKey: false, working: false, failed: false };
let active: Promise<void> | undefined;
let changing = false;

function publish(next: BackupStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export function backupStatus() { return status; }
export function subscribeBackupStatus(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function scheduledFiles() {
  if (!directory.exists) return [];
  return directory.list().flatMap((file) => {
    if (!(file instanceof File) || file.size < 29) return [];
    const match = /^automatic-(\d{13})\.terra$/.exec(file.name);
    return match ? [{ file, time: Number(match[1]) }] : [];
  }).sort((a, b) => b.time - a.time);
}

export function scheduledBackupBytes() {
  return scheduledFiles().reduce((total, { file }) => total + file.size, 0);
}

async function readSchedule() {
  const saved = await SecureStore.getItemAsync(scheduleId, options);
  try {
    const config = JSON.parse(saved ?? '{}') as Schedule;
    if ((config.frequency === 'manual' || config.frequency === 'weekly' || config.frequency === 'monthly') &&
      typeof config.key === 'string' && normalizeRecoveryKey(config.key)) return config;
  } catch { /* Una configuració local invàlida mai activa la feina. */ }
  return { frequency: 'manual' } as Schedule;
}

export async function refreshBackupStatus() {
  const [schedule, date] = await Promise.all([readSchedule(), SecureStore.getItemAsync(manualDate, options)]);
  const local = scheduledFiles()[0]?.time;
  const manual = Number(date);
  const validManual = Number.isSafeInteger(manual) && manual > 0 && manual <= 8.64e15 ? manual : 0;
  // La clau continua disponible encara que desactivem les còpies automàtiques.
  publish({ ...status, frequency: schedule.frequency, hasKey: !!schedule.key, local,
    last: Math.max(validManual, local ?? 0) || undefined });
}

export async function recordGeneratedBackup(time: number) {
  await SecureStore.setItemAsync(manualDate, String(time), options);
  await refreshBackupStatus();
}

export async function configureBackupFrequency(frequency: BackupFrequency, showKey: RequestBackupKey) {
  if (active || changing) return;
  changing = true;
  try {
    const previous = await readSchedule();
    if (frequency === 'manual') {
      if (previous.key) await SecureStore.setItemAsync(scheduleId, JSON.stringify({ frequency, key: previous.key }), options);
      else await SecureStore.deleteItemAsync(scheduleId, options);
    }
    else {
      const key = previous.key ?? await newRecoveryKey();
      if (!previous.key && !(await showKey(key))) return;
      await SecureStore.setItemAsync(scheduleId, JSON.stringify({ frequency, key }), options);
    }
    publish({ ...status, failed: false });
    await refreshBackupStatus();
  } finally { changing = false; }
}

export function scheduledBackupDue(frequency: BackupFrequency, last: number | undefined, now: number) {
  if (frequency === 'manual') return false;
  if (last === undefined) return true;
  if (frequency === 'weekly') return now - last >= 7 * 86_400_000;
  const next = new Date(last);
  const day = next.getDate();
  next.setDate(1);
  next.setMonth(next.getMonth() + 1);
  next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
  return now >= +next;
}

export function runScheduledBackup() {
  if (active || changing || AppState.currentState !== 'active') return;
  active = run().finally(() => { active = undefined; });
  return active;
}

async function run() {
  try {
    const schedule = await readSchedule();
    const created = Date.now();
    if (!schedule.key || AppState.currentState !== 'active' ||
      !scheduledBackupDue(schedule.frequency, scheduledFiles()[0]?.time, created)) return;
    publish({ ...status, working: true, failed: false });
    await writeScheduledBackup(directory, schedule.key, created);
    // Només alliberem còpies substituïbles quan ja existeix el fitxer nou complet.
    for (const old of scheduledFiles().slice(1)) old.file.delete();
    await refreshBackupStatus();
  } catch { publish({ ...status, failed: true }); }
  finally { if (status.working) publish({ ...status, working: false }); }
}

export async function shareLastScheduledBackup(title: string) {
  const latest = scheduledFiles()[0];
  return latest ? exportScheduledFile(latest.file, title) : false;
}

export async function showScheduledKey(show: RequestBackupKey) {
  const { key } = await readSchedule();
  if (key) await show(key);
}

export async function deleteLocalScheduledBackup() {
  await active;
  for (const { file } of scheduledFiles()) file.delete();
  await refreshBackupStatus();
}

export async function forgetBackupDevice() {
  await active;
  await SecureStore.deleteItemAsync(scheduleId, options);
  await SecureStore.deleteItemAsync(manualDate, options);
  for (const { file } of scheduledFiles()) file.delete();
  publish({ frequency: 'manual', hasKey: false, working: false, failed: false });
}
