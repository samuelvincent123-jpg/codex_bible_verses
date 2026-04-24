import { CURATED_VERSES } from '../constants/verses';
import { sendVerseNotificationAsync } from './notifications';
import {
  applyVerseToState,
  loadPersistedState,
  savePersistedState,
} from './storage';
import { chooseRandomVerse, fetchVerseRecord } from './recoveryVersion';
import { updateVerseWidgetAsync } from './widget';
import { RefreshReason } from '../types';

export async function refreshStoredVerse(
  reason: RefreshReason,
  options?: {
    notify?: boolean;
  }
) {
  const currentState = await loadPersistedState();
  const selectedDefinition = chooseRandomVerse(CURATED_VERSES, currentState.filter);
  const verse = await fetchVerseRecord(selectedDefinition, reason);
  const nextState = applyVerseToState(currentState, verse);

  await savePersistedState(nextState);
  await updateVerseWidgetAsync(verse);

  if (options?.notify) {
    await sendVerseNotificationAsync(verse);
  }

  return nextState;
}
