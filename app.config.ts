import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Recovery Verse Refresh',
  slug: 'recovery-verse-refresh',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'recoveryverserefresh',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#f4efe2',
  },
  ios: {
    bundleIdentifier: 'com.prodian.recoveryverserefresh',
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#f4efe2',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: 'com.prodian.recoveryverserefresh',
  },
  web: {
    favicon: './assets/favicon.png',
    output: 'single',
  },
  plugins: [
    'expo-notifications',
    'expo-background-task',
    [
      'expo-widgets',
      {
        bundleIdentifier: 'com.prodian.recoveryverserefresh.ExpoWidgetsTarget',
        groupIdentifier: 'group.com.prodian.recoveryverserefresh',
        widgets: [
          {
            name: 'VerseWidget',
            displayName: 'Verse Refresh',
            description: 'Shows the latest Recovery Version verse.',
            supportedFamilies: ['systemSmall', 'systemMedium'],
            contentMarginsDisabled: false,
          },
        ],
      },
    ],
  ],
  extra: {
    refreshMinutes: 15,
  },
};

export default config;
