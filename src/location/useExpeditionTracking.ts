// Connecta el cicle de vida de l'aplicació amb el controlador natiu. La captura de fons no depèn d'aquest hook.
import { useCallback, useEffect, useState } from 'react';
import { pauseTrip, resumeTrip } from '../database/explorationRepository';
import { setGpsPaused } from '../database/gpsInbox';
import type { StringKey } from '../i18n/strings';
import type { GpsPower, TrackingProfile, Trip } from '../types/exploration';
import { reconcileCapture, stopCapture, stopVisibleCapture } from './captureService';
import { recoverRecordings } from './recordings';

export function useExpeditionTracking({ trip, ready, active, real, automatic, paused, profile, power, notice, refresh, reportError }: {
  trip: Trip | null; ready: boolean; active: boolean; real: boolean; automatic: boolean; paused: boolean;
  profile: TrackingProfile; power: GpsPower; notice: string; refresh: () => Promise<void>; reportError: (key: StringKey) => void;
}) {
  const [blocked, block] = useState(false);
  const tripId = trip?.id;
  const recordingSince = trip?.recordingSince;
  const tripPaused = trip?.pausedAt != null;
  const syncCapture = useCallback(async () => {
    const issue = await reconcileCapture(notice);
    if (issue) reportError(issue);
  }, [notice, reportError]);

  useEffect(() => {
    if (!ready) return;
    if (!real) void stopCapture().catch(() => reportError('trackingError'));
    else if (!active) stopVisibleCapture();
    else void syncCapture().catch(() => reportError('trackingError'));
  }, [ready, real, active, automatic, paused, profile, power, tripId, recordingSince, tripPaused, syncCapture, reportError]);

  const clearCaptureBlock = useCallback(() => block(false), []);
  const stopAfterReadFailure = useCallback(() => { void stopCapture().catch(() => undefined); }, []);

  function requestStop() {
    block(true);
    return Promise.allSettled([stopCapture()]).then(([result]) => result);
  }

  async function pauseCapture() {
    const stopped = requestStop();
    // Aturem el sensor alhora que tanquem l'entrada de noves posicions. La cua existent continua recuperable.
    await setGpsPaused(true);
    if (tripId !== undefined) await pauseTrip(tripId);
    await recoverRecordings(true);
    await refresh();
    if ((await stopped).status === 'rejected') throw new Error('Could not stop the native GPS task.');
  }

  async function resumeCapture(next: TrackingProfile) {
    await recoverRecordings(true);
    if (tripId !== undefined && tripPaused) await resumeTrip(tripId, next);
    await setGpsPaused(false);
    block(false);
    await syncCapture();
    await refresh();
  }

  return { trackingPaused: blocked || paused || tripPaused, clearCaptureBlock, stopAfterReadFailure, syncCapture,
    requestStop, pauseCapture, resumeCapture };
}
