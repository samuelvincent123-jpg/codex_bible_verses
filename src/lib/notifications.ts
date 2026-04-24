import * as Notifications from 'expo-notifications';

import { VerseRecord } from '../types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function truncate(text: string, limit: number) {
  return text.length > limit ? `${text.slice(0, limit - 1).trim()}…` : text;
}

export async function requestNotificationPermissionAsync() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return current;
  }

  return Notifications.requestPermissionsAsync();
}

export async function sendVerseNotificationAsync(verse: VerseRecord) {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Recovery Version refresh',
      body: `${verse.displayReference} - ${truncate(verse.text, 140)}`,
      data: {
        reference: verse.displayReference,
        sourceUrl: verse.sourceUrl,
      },
    },
    trigger: null,
  });
}
