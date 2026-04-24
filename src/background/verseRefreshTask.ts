import * as BackgroundTask from 'expo-background-task';
import { BackgroundTaskResult } from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { REFRESH_INTERVAL_MS } from '../constants/verses';
import { refreshStoredVerse } from '../lib/verseState';

export const VERSE_REFRESH_TASK = 'recovery-verse-refresh-task';

if (!TaskManager.isTaskDefined(VERSE_REFRESH_TASK)) {
  TaskManager.defineTask(VERSE_REFRESH_TASK, async () => {
    try {
      await refreshStoredVerse('backgroundTask', { notify: true });
      return BackgroundTaskResult.Success;
    } catch {
      return BackgroundTaskResult.Failed;
    }
  });
}

export async function registerVerseRefreshTaskAsync() {
  const taskManagerAvailable = await TaskManager.isAvailableAsync();
  if (!taskManagerAvailable) {
    return {
      available: false,
      registered: false,
      status: 'TaskManager unavailable in Expo Go',
    };
  }

  const existing = await TaskManager.isTaskRegisteredAsync(VERSE_REFRESH_TASK);
  if (!existing) {
    await BackgroundTask.registerTaskAsync(VERSE_REFRESH_TASK, {
      minimumInterval: REFRESH_INTERVAL_MS / 60000,
    });
  }

  const status = await BackgroundTask.getStatusAsync();
  return {
    available: true,
    registered: true,
    status: String(status),
  };
}
