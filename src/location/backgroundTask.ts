// Rep els lots de GPS que el sistema entrega quan la pantalla no està oberta.
import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { markBackgroundTaskError } from '../database/explorationRepository';
import { notifyRecordings, recordLocations } from './recordings';

export const EXPLORATION_TASK = 'terra-uncovered-location';

TaskManager.defineTask<{ locations: LocationObject[] }>(EXPLORATION_TASK, async ({ data, error }) => {
  if (error) {
    await markBackgroundTaskError();
    notifyRecordings();
  } else if (data?.locations?.length) {
    await recordLocations(data.locations, 'background');
  }
});
