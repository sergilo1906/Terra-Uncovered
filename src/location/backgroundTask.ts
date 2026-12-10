// Rep els lots de GPS que el sistema entrega quan la pantalla no està oberta.
import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { markBackgroundTaskError } from '../database/explorationRepository';
import { saveGpsIssue } from '../database/gpsInbox';
import { adaptRegisteredIosCapture, stopCapture } from './captureService';
import { capturePhase, setCapturePhase } from './captureState';
import { notifyRecordings, recordLocations } from './recordings';
import { sendGpsNotice } from './gpsNotices';
import { EXPLORATION_TASK, trackingPermission } from './tracking';

// index.js registra la tasca abans d'obrir la interfície perquè el sistema la pugui executar pel seu compte.
TaskManager.defineTask<{ locations: LocationObject[] }>(EXPLORATION_TASK, async ({ data, error }) => {
  try {
    if (error) {
      setCapturePhase('recoverable');
      await saveGpsIssue('trackingError');
      await markBackgroundTaskError();
      notifyRecordings();
    } else if (Array.isArray(data?.locations) && data.locations.length) {
      // Entre dos lots l'usuari pot haver tret el permís des dels ajustos del telèfon.
      const issue = await trackingPermission('background');
      if (issue === 'foregroundDenied' || issue === 'backgroundDenied' || issue === 'gpsApproximate') {
        await stopCapture(issue);
        setCapturePhase(issue === 'gpsApproximate' ? 'approximate' : 'permission');
        await saveGpsIssue(issue);
        await markBackgroundTaskError();
        notifyRecordings();
      } else if (!issue) {
        if (await recordLocations(data.locations, 'background')) {
          if (capturePhase() !== 'paused') setCapturePhase('background');
          await adaptRegisteredIosCapture().catch(() => undefined);
        }
        return;
      } else if (issue === 'gpsDisabled') { setCapturePhase('gpsDisabled'); await saveGpsIssue(issue); notifyRecordings(); }
    }
  } catch {
    // Si el disc és ple, la pausa a SQLite també pot fallar. Igualment aturem el sensor.
    await stopCapture('trackingError').catch(() => undefined);
    setCapturePhase('recoverable');
    await saveGpsIssue('trackingError').catch(() => undefined);
    await markBackgroundTaskError().catch(() => undefined);
    notifyRecordings();
  }
  await sendGpsNotice().catch(() => undefined);
});
