// Connecta el cicle de vida de l'aplicació amb el controlador natiu. La captura de fons no depèn d'aquest hook.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { pauseTrip, resumeTrip } from '../database/explorationRepository';
import { setGpsPaused } from '../database/gpsInbox';
import type { StringKey } from '../i18n/strings';
import type { GpsPower, TrackingProfile, Trip } from '../types/exploration';
import { reconcileCapture, stopCapture, stopVisibleCapture } from './captureService';
import { cancelMapPosition, locateForMap } from './mapPosition';
import { recoverRecordings } from './recordings';

export function useExpeditionTracking({ trip, ready, active, real, automatic, paused, profile, power, notice, refresh, reportError }: {
  trip: Trip | null; ready: boolean; active: boolean; real: boolean; automatic: boolean; paused: boolean;
  profile: TrackingProfile; power: GpsPower; notice: string; refresh: () => Promise<void>; reportError: (key: StringKey) => void;
}) {
  const [blocked, block] = useState(false);
  const tripId = trip?.id;
  const recordingSince = trip?.recordingSince;
  const tripPaused = trip?.pausedAt != null;

  useEffect(() => {
    if (!real) { cancelMapPosition(true); return; }
    // Aquesta lectura arrenca abans de SQLite i només consulta el permís existent.
    function foreground() {
      if (AppState.currentState === 'active') void locateForMap(false);
    }
    foreground();
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') foreground();
      else if (next === 'background') cancelMapPosition();
    });
    return () => { state.remove(); cancelMapPosition(true); };
  }, [real]);
  const syncCapture = useCallback(async (retry = false) => {
    const issue = await reconcileCapture(notice, retry);
    if (issue) reportError(issue);
  }, [notice, reportError]);

  useEffect(() => {
    if (!ready) return;
    if (!real) void stopCapture('simulation').catch(() => reportError('trackingError'));
    else if (!active) stopVisibleCapture();
    else void syncCapture().catch(() => reportError('trackingError'));
  }, [ready, real, active, automatic, paused, profile, power, tripId, recordingSince, tripPaused, syncCapture, reportError]);

  const clearCaptureBlock = useCallback(() => block(false), []);
  const stopAfterReadFailure = useCallback(() => { void stopCapture('trackingError').catch(() => undefined); }, []);

  function requestStop() {
    block(true);
    cancelMapPosition();
    return Promise.allSettled([stopCapture()]).then(([result]) => result);
  }

  async function pauseCapture(closeJournalCapture = false) {
    const stopped = requestStop();
    // Aturem el sensor alhora que tanquem l'entrada de noves posicions. La cua existent continua recuperable.
    await setGpsPaused(true);
    if (tripId !== undefined && (!automatic || closeJournalCapture)) await pauseTrip(tripId);
    await recoverRecordings(true);
    await refresh();
    if ((await stopped).status === 'rejected') throw new Error('Could not stop the native GPS task.');
  }

  async function resumeCapture(next: TrackingProfile) {
    await recoverRecordings(true);
    if (!automatic && tripId !== undefined && tripPaused) await resumeTrip(tripId, next);
    await setGpsPaused(false);
    block(false);
    await syncCapture();
    await refresh();
  }

  return { trackingPaused: blocked || paused || (!automatic && tripPaused), clearCaptureBlock, stopAfterReadFailure, syncCapture,
    requestStop, pauseCapture, resumeCapture };
}
