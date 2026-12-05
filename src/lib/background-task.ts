import * as BackgroundTask from 'expo-background-task';
import { isRunningInExpoGo } from 'expo';
import * as TaskManager from 'expo-task-manager';

import { rescheduleNotifications } from './notifications';
import { syncWidget } from './widget';

const TASK = 'refresh-prayer-alerts';

// Must run at module scope: the system can start the app just to execute this.
TaskManager.defineTask(TASK, async () => {
  try {
    syncWidget();
    await rescheduleNotifications();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Tops up scheduled alerts and the widget about twice a day, so they continue if the app stays closed. */
export async function registerBackgroundRefresh(): Promise<void> {
  if (isRunningInExpoGo()) return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 12 * 60 });
  } catch (error) {
    console.warn('Background refresh is unavailable', error);
  }
}
