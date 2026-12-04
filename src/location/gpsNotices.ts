// Avisos locals i opcionals. No inclouen llocs concrets, coordenades ni informació del recorregut.
import { getLocales } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { database, write } from '../database/database';
import { getPreference, savePreference } from '../database/preferences';

const channel = 'expedition-discoveries';
const notificationId = 'terra-uncovered-exploration';
const interval = 15 * 60_000;
const preference = 'localGpsNoticesSince';

Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
}) });

export async function enableGpsNotices(enabled: boolean) {
  if (!enabled) {
    await savePreference(preference, '0');
    await Notifications.dismissNotificationAsync(notificationId).catch(() => undefined);
    return false;
  }
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channel, {
    // eslint-disable-next-line import/namespace -- Expo exporta AndroidImportance a través del fitxer de tipus i valors del canal.
    name: 'Terra Uncovered · Exploration', importance: Notifications.AndroidImportance.LOW,
    enableVibrate: false, sound: null,
  });
  const current = await Notifications.getPermissionsAsync();
  const next = current.granted || !current.canAskAgain ? current
    : await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: false } });
  if (next.granted) await savePreference(preference, String(Date.now()));
  return next.granted;
}

export async function gpsNoticesEnabled() {
  return Number(await getPreference(preference)) > 0 && (await Notifications.getPermissionsAsync()).granted;
}

export async function sendGpsNotice() {
  const since = Number(await getPreference(preference));
  const time = Date.now();
  if (!Number.isSafeInteger(since) || since <= 0 || since > time) return;
  const db = await database();
  const config = await db.getFirstAsync<{ notice_at: number; error: string | null }>('SELECT notice_at,error FROM gps_runtime WHERE id=1');
  if (!config || time - config.notice_at < interval || !(await Notifications.getPermissionsAsync()).granted) return;
  const events = await write(async (transaction) => {
    const state = await transaction.getFirstAsync<{ notice_at: number; error: string | null }>('SELECT notice_at,error FROM gps_runtime WHERE id=1');
    const setting = await transaction.getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key=?', preference);
    if (!state || time - state.notice_at < interval || Number(setting?.value) !== since) return null;
    const rows = await transaction.getAllAsync<{ id: string }>(`SELECT id FROM (
      SELECT 'place:'||place AS id FROM poi_events WHERE discovered_at>=? AND shown=0
      UNION ALL SELECT 'award:'||territory FROM unlock_awards WHERE unlocked_at>=? AND shown=0
    ) WHERE id NOT IN (SELECT id FROM gps_notices) LIMIT 80`, since, since);
    const issue = state.error ? `issue:${state.error}:${new Date(time).toISOString().slice(0, 10)}` : null;
    const error = !!issue && !await transaction.getFirstAsync('SELECT 1 FROM gps_notices WHERE id=?', issue);
    if (!rows.length && !error) return null;
    // Reservem el grup a SQLite perquè dos lots GPS no enviïn el mateix avís.
    const ids = rows.map(({ id }) => id);
    if (issue && error) ids.push(issue);
    for (const id of ids) await transaction.runAsync('INSERT OR IGNORE INTO gps_notices VALUES(?)', id);
    await transaction.runAsync('UPDATE gps_runtime SET notice_at=? WHERE id=1', time);
    return { count: rows.length, error, ids, previousNoticeAt: state.notice_at };
  });
  if (!events) return;
  try {
    const language = await getPreference('language');
    const spanish = language === 'es' || (language !== 'en' && getLocales()[0]?.languageCode === 'es');
    const discoveries = spanish ? `Nuevos descubrimientos · ${events.count}.` : `New discoveries · ${events.count}.`;
    const issue = spanish ? 'El seguimiento necesita atención. Revisa su estado en la app.' : 'Tracking needs attention. Check its status in the app.';
    if (Number(await getPreference(preference)) !== since) return;
    // Un únic identificador manté agrupats els avisos lliurats pel sistema.
    await Notifications.scheduleNotificationAsync({ identifier: notificationId, content: { title: 'Terra Uncovered',
      body: [events.count > 0 ? discoveries : '', events.error ? issue : ''].filter(Boolean).join(' '), sound: false },
    trigger: Platform.OS === 'android' ? { channelId: channel } : null });
    // Si l'usuari ha retirat el consentiment durant el lliurament, retirem l'avís del sistema.
    if (Number(await getPreference(preference)) !== since) await Notifications.dismissNotificationAsync(notificationId).catch(() => undefined);
  } catch (failure) {
    // Si el sistema rebutja l'avís, el següent lot pot tornar a provar els mateixos descobriments.
    await write(async (transaction) => {
      const result = await transaction.runAsync('UPDATE gps_runtime SET notice_at=? WHERE id=1 AND notice_at=?', events.previousNoticeAt, time);
      if (result.changes) for (const id of events.ids) await transaction.runAsync('DELETE FROM gps_notices WHERE id=?', id);
    });
    throw failure;
  }
}
