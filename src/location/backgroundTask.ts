// Rep els lots de GPS que el sistema entrega quan la pantalla no està oberta.
import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { markBackgroundTaskError } from '../database/explorationRepository';
import { notifyRecordings, recordLocations } from './recordings';
import { EXPLORATION_TASK, stopBackgroundTracking, trackingPermission } from './tracking';

// index.js registra la tasca abans d'obrir la interfície perquè el sistema la pugui executar pel seu compte.
TaskManager.defineTask<{ locations: LocationObject[] }>(EXPLORATION_TASK, async ({ data, error }) => {
  try {
    if (error) {
      await markBackgroundTaskError();
      notifyRecordings();
    } else if (Array.isArray(data?.locations) && data.locations.length) {
      // Entre dos lots l'usuari pot haver tret el permís des dels ajustos del telèfon.
      const issue = await trackingPermission('background');
      if (issue === 'foregroundDenied' || issue === 'backgroundDenied') {
        await stopBackgroundTracking();
        await markBackgroundTaskError(true);
        notifyRecordings();
      } else if (!issue) await recordLocations(data.locations, 'background');
    }
  } catch {
    // Si el disc és ple, la pausa a SQLite també pot fallar. Igualment aturem el sensor.
    await stopBackgroundTracking().catch(() => undefined);
    await markBackgroundTaskError(true).catch(() => undefined);
    notifyRecordings();
  }
});
