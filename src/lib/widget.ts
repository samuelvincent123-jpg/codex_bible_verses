import { Platform } from 'react-native';

import { VerseRecord, WidgetVersePayload } from '../types';

function buildWidgetPayload(verse: VerseRecord): WidgetVersePayload {
  return {
    reference: verse.displayReference,
    text: verse.text,
    testament: verse.testament === 'old' ? 'Old Testament' : 'New Testament',
    updatedAt: verse.fetchedAt,
  };
}

export async function updateVerseWidgetAsync(verse: VerseRecord | null) {
  if (!verse || Platform.OS !== 'ios') {
    return;
  }

  try {
    const widgetModule = await import('../widgets/VerseWidget');
    widgetModule.default.updateSnapshot(buildWidgetPayload(verse));
  } catch {
    // Widgets are optional during simulator and non-widget builds.
  }
}
