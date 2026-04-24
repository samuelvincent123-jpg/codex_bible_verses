import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';

import { REFRESH_INTERVAL_MS, TESTAMENT_FILTER_OPTIONS } from './src/constants/verses';
import { requestNotificationPermissionAsync } from './src/lib/notifications';
import {
  EMPTY_STATE,
  loadPersistedState,
  savePersistedState,
  setCurrentVerseInState,
  setFilterInState,
  toggleFavoriteInState,
} from './src/lib/storage';
import { updateVerseWidgetAsync } from './src/lib/widget';
import { refreshStoredVerse } from './src/lib/verseState';
import { registerVerseRefreshTaskAsync } from './src/background/verseRefreshTask';
import { PersistedState, RefreshReason, TestamentFilter, VerseRecord } from './src/types';

function formatVerseForSharing(verse: VerseRecord) {
  return `"${verse.text}"\n\n${verse.displayReference}\nRecovery Version\n${verse.sourceUrl}`;
}

function formatTimestamp(timestamp: string | null) {
  if (!timestamp) {
    return 'Not refreshed yet';
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

function verseMatchesFilter(verse: VerseRecord | null, filter: TestamentFilter) {
  if (!verse || filter === 'all') {
    return true;
  }

  return verse.testament === filter;
}

type Palette = {
  background: string;
  panel: string;
  panelMuted: string;
  panelStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  border: string;
  chip: string;
  chipActive: string;
};

function buildPalette(scheme: ReturnType<typeof useColorScheme>): Palette {
  if (scheme === 'dark') {
    return {
      background: '#130f0a',
      panel: '#1c1610',
      panelMuted: '#261d14',
      panelStrong: '#332615',
      text: '#f6eddc',
      textMuted: '#cabda3',
      accent: '#d6a24c',
      accentText: '#251a0b',
      border: '#4b3820',
      chip: '#2c2218',
      chipActive: '#d6a24c',
    };
  }

  return {
    background: '#efe6d5',
    panel: '#fbf7ef',
    panelMuted: '#f2eadc',
    panelStrong: '#eadbc0',
    text: '#22170f',
    textMuted: '#7c6543',
    accent: '#9f6f22',
    accentText: '#fff7ea',
    border: '#d7c3a4',
    chip: '#f5eee1',
    chipActive: '#9f6f22',
  };
}

function DecorativeBackdrop({ palette }: { palette: Palette }) {
  return (
    <>
      <View
        pointerEvents="none"
        style={[
          styles.blob,
          styles.blobTop,
          { backgroundColor: palette.panelStrong, opacity: 0.55 },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.blob,
          styles.blobBottom,
          { backgroundColor: palette.chipActive, opacity: 0.12 },
        ]}
      />
    </>
  );
}

function FilterChip({
  active,
  label,
  onPress,
  palette,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  palette: Palette;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: active ? palette.chipActive : palette.chip,
          borderColor: active ? palette.chipActive : palette.border,
        },
      ]}>
      <Text
        style={[
          styles.filterChipText,
          { color: active ? palette.accentText : palette.text },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ActionButton({
  label,
  onPress,
  palette,
  solid = false,
}: {
  label: string;
  onPress: () => void;
  palette: Palette;
  solid?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.actionButton,
        {
          backgroundColor: solid ? palette.accent : palette.panelMuted,
          borderColor: solid ? palette.accent : palette.border,
        },
      ]}>
      <Text
        style={[
          styles.actionButtonText,
          { color: solid ? palette.accentText : palette.text },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function SectionTitle({
  title,
  subtitle,
  palette,
}: {
  title: string;
  subtitle?: string;
  palette: Palette;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: palette.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.sectionSubtitle, { color: palette.textMuted }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function VerseListCard({
  verse,
  palette,
  onPress,
}: {
  verse: VerseRecord;
  palette: Palette;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.historyCard,
        { backgroundColor: palette.panelMuted, borderColor: palette.border },
      ]}>
      <Text style={[styles.historyReference, { color: palette.text }]}>
        {verse.displayReference}
      </Text>
      <Text style={[styles.historyText, { color: palette.textMuted }]} numberOfLines={3}>
        {verse.text}
      </Text>
    </Pressable>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const palette = useMemo(() => buildPalette(scheme), [scheme]);
  const isWeb = Platform.OS === 'web';

  const [appState, setAppState] = useState<PersistedState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notificationState, setNotificationState] = useState('Checking notification access...');
  const [backgroundState, setBackgroundState] = useState('Checking background refresh support...');

  const refreshLock = useRef(false);

  const favoriteIds = useMemo(
    () => new Set(appState.favorites.map((favorite) => favorite.id)),
    [appState.favorites]
  );

  const currentVerse = appState.currentVerse;
  const currentIsFavorite = currentVerse ? favoriteIds.has(currentVerse.id) : false;

  const hydrateState = async () => {
    const state = await loadPersistedState();
    startTransition(() => setAppState(state));
    if (state.currentVerse) {
      await updateVerseWidgetAsync(state.currentVerse);
    }
    return state;
  };

  const refreshVerse = async (reason: RefreshReason) => {
    if (refreshLock.current) {
      return;
    }

    refreshLock.current = true;
    setRefreshing(true);
    setError(null);

    try {
      const nextState = await refreshStoredVerse(reason);
      startTransition(() => setAppState(nextState));
      setFeedback(
        reason === 'manual'
          ? 'Fetched a fresh verse.'
          : reason === 'filterChange'
            ? 'Updated the verse for your selected testament.'
            : 'Verse refreshed.'
      );
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : 'Verse refresh failed. Please try again.'
      );
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const state = await hydrateState();
        if (isWeb) {
          if (!mounted) {
            return;
          }

          setNotificationState('Web mode: browser notifications are not configured in this build.');
          setBackgroundState('Web mode: verse refresh runs while this page is open.');
        } else {
          const permission = await requestNotificationPermissionAsync();
          if (!mounted) {
            return;
          }

          setNotificationState(
            permission.granted
              ? 'Notifications enabled.'
              : 'Notifications are off. You can still use the app and widgets.'
          );

          const backgroundInfo = await registerVerseRefreshTaskAsync();
          if (!mounted) {
            return;
          }

          setBackgroundState(
            backgroundInfo.available
              ? 'Background refresh is registered. iOS decides the exact run time after the 15 minute minimum.'
              : 'Background refresh requires a development build on a physical iPhone.'
          );
        }

        if (!state.currentVerse) {
          await refreshVerse('initial');
        } else {
          setLoading(false);
        }
      } catch (bootstrapError) {
        if (!mounted) {
          return;
        }

        setError(
          bootstrapError instanceof Error
            ? bootstrapError.message
            : 'App setup failed.'
        );
        setLoading(false);
      }
    };

    void bootstrap();

    return () => {
      mounted = false;
    };
  }, [isWeb]);

  useEffect(() => {
    const timer = setInterval(() => {
      void refreshVerse('foregroundTimer');
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [appState.filter]);

  const persistState = async (nextState: PersistedState) => {
    await savePersistedState(nextState);
    startTransition(() => setAppState(nextState));
  };

  const handleFilterChange = async (filter: TestamentFilter) => {
    if (filter === appState.filter) {
      return;
    }

    const nextState = setFilterInState(appState, filter);
    await persistState(nextState);
    setFeedback(`Filter set to ${filter === 'all' ? 'both testaments' : `${filter} testament`}.`);

    if (!verseMatchesFilter(nextState.currentVerse, filter)) {
      await refreshVerse('filterChange');
    }
  };

  const handleCopy = async () => {
    if (!currentVerse) {
      return;
    }

    await Clipboard.setStringAsync(formatVerseForSharing(currentVerse));
    setFeedback('Verse copied to the clipboard.');
  };

  const handleShare = async () => {
    if (!currentVerse) {
      return;
    }

    await Share.share({ message: formatVerseForSharing(currentVerse) });
  };

  const handleToggleFavorite = async () => {
    if (!currentVerse) {
      return;
    }

    const nextState = toggleFavoriteInState(appState, currentVerse);
    await persistState(nextState);
    setFeedback(
      currentIsFavorite ? 'Removed from favorites.' : 'Saved this verse to favorites.'
    );
  };

  const handleUseSavedVerse = async (
    verse: VerseRecord,
    reason: Extract<RefreshReason, 'historySelect' | 'favoriteSelect'>
  ) => {
    const nextState = setCurrentVerseInState(appState, verse);
    await persistState(nextState);
    await updateVerseWidgetAsync(verse);
    setFeedback(reason === 'historySelect' ? 'Loaded a verse from history.' : 'Loaded a favorite verse.');
  };

  const openCurrentSource = async () => {
    if (!currentVerse) {
      return;
    }

    await Linking.openURL(currentVerse.sourceUrl);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <DecorativeBackdrop palette={palette} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={[styles.eyebrow, { color: palette.accent }]}>Recovery Version Bible</Text>
          <Text style={[styles.heroTitle, { color: palette.text }]}>
            Refresh a verse every 15 minutes
          </Text>
          <Text style={[styles.heroBody, { color: palette.textMuted }]}>
            Verses are fetched live from the Recovery Version text site, shown one at a time,
            and synced across notifications, history, favorites, and the iPhone widget.
          </Text>
        </View>

        <View
          style={[
            styles.verseCard,
            { backgroundColor: palette.panel, borderColor: palette.border },
          ]}>
          <Text style={[styles.cardLabel, { color: palette.accent }]}>
            {currentVerse
              ? currentVerse.testament === 'old'
                ? 'Old Testament'
                : 'New Testament'
              : 'Waiting for your first verse'}
          </Text>
          <Text style={[styles.verseText, { color: palette.text }]}>
            {loading
              ? 'Preparing your first Recovery Version verse...'
              : currentVerse?.text ?? 'No verse is loaded yet.'}
          </Text>
          <Text style={[styles.referenceText, { color: palette.textMuted }]}>
            {currentVerse?.displayReference ?? 'Tap refresh to fetch a verse'}
          </Text>

          <View style={styles.actionsRow}>
            <ActionButton
              label={refreshing ? 'Refreshing...' : 'Refresh now'}
              onPress={() => {
                void refreshVerse('manual');
              }}
              palette={palette}
              solid
            />
            <ActionButton
              label={currentIsFavorite ? 'Unfavorite' : 'Favorite'}
              onPress={() => {
                void handleToggleFavorite();
              }}
              palette={palette}
            />
          </View>

          <View style={styles.actionsRow}>
            <ActionButton
              label="Copy"
              onPress={() => {
                void handleCopy();
              }}
              palette={palette}
            />
            <ActionButton
              label="Share"
              onPress={() => {
                void handleShare();
              }}
              palette={palette}
            />
            <ActionButton
              label="Open source"
              onPress={() => {
                void openCurrentSource();
              }}
              palette={palette}
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle
            title="Testament filter"
            subtitle="Switch between Old Testament, New Testament, or both."
            palette={palette}
          />
          <View style={styles.filterRow}>
            {TESTAMENT_FILTER_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                active={appState.filter === option.value}
                label={option.label}
                onPress={() => {
                  void handleFilterChange(option.value);
                }}
                palette={palette}
              />
            ))}
          </View>
        </View>

        <View
          style={[
            styles.statusPanel,
            { backgroundColor: palette.panelMuted, borderColor: palette.border },
          ]}>
          <SectionTitle title="Status" palette={palette} />
          <Text style={[styles.statusLine, { color: palette.textMuted }]}>
            Last refresh: {formatTimestamp(appState.lastRefreshAt)}
          </Text>
          <Text style={[styles.statusLine, { color: palette.textMuted }]}>
            Notifications: {notificationState}
          </Text>
          <Text style={[styles.statusLine, { color: palette.textMuted }]}>
            Background: {backgroundState}
          </Text>
          <Text style={[styles.statusLine, { color: palette.textMuted }]}>
            Widget note: Widgets require a development build on a physical iPhone and will show
            the latest verse after the app runs once. On the web, this feature is unavailable.
          </Text>
          {feedback ? (
            <Text style={[styles.statusLine, { color: palette.accent }]}>{feedback}</Text>
          ) : null}
          {error ? (
            <Text style={[styles.statusLine, { color: '#c65b4b' }]}>{error}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionTitle
            title="Favorites"
            subtitle="Tap any favorite to place it back on the main card."
            palette={palette}
          />
          {appState.favorites.length ? (
            appState.favorites.map((verse) => (
              <VerseListCard
                key={`favorite-${verse.id}`}
                verse={verse}
                palette={palette}
                onPress={() => {
                  void handleUseSavedVerse(verse, 'favoriteSelect');
                }}
              />
            ))
          ) : (
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              Favorite verses you save will appear here.
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <SectionTitle
            title="History"
            subtitle="Recent verses stay here so you can revisit them anytime."
            palette={palette}
          />
          {appState.history.length ? (
            appState.history.map((verse, index) => (
              <VerseListCard
                key={`history-${verse.id}-${verse.fetchedAt}-${index}`}
                verse={verse}
                palette={palette}
                onPress={() => {
                  void handleUseSavedVerse(verse, 'historySelect');
                }}
              />
            ))
          ) : (
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              Your refresh history will build automatically.
            </Text>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: palette.textMuted }]}>
            Copyright note: the app fetches verse text live from the Recovery Version website you
            selected instead of bundling a local Bible database into the app binary.
          </Text>
          <Text style={[styles.footerText, { color: palette.textMuted }]}>
            Testing note: Expo Go is fine for basic UI checks, but notifications, background refresh,
            and widgets need a development build on an actual iPhone.
          </Text>
          <Text style={[styles.footerText, { color: palette.textMuted }]}>
            Web note: the deployed site works great for reading, refreshing, filtering, favorites,
            history, copy, and sharing in Safari on iPhone.
          </Text>
          {Platform.OS === 'ios' ? (
            <Text style={[styles.footerText, { color: palette.textMuted }]}>
              Bundle identifier: com.prodian.recoveryverserefresh
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 48,
    gap: 20,
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
  blobTop: {
    width: 220,
    height: 220,
    top: -40,
    right: -40,
  },
  blobBottom: {
    width: 260,
    height: 260,
    bottom: 100,
    left: -90,
  },
  hero: {
    marginTop: 6,
    gap: 8,
  },
  eyebrow: {
    fontSize: 13,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', default: 'sans-serif-medium' }),
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', default: 'sans-serif-medium' }),
  },
  heroBody: {
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 620,
  },
  verseCard: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 14,
  },
  cardLabel: {
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', default: 'sans-serif-medium' }),
  },
  verseText: {
    fontSize: 29,
    lineHeight: 40,
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
  },
  referenceText: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: Platform.select({ ios: 'AvenirNext-Medium', default: 'sans-serif' }),
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionButton: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', default: 'sans-serif-medium' }),
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 21,
    fontFamily: Platform.select({ ios: 'AvenirNext-Bold', default: 'sans-serif-medium' }),
  },
  sectionSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  filterChipText: {
    fontSize: 14,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', default: 'sans-serif-medium' }),
  },
  statusPanel: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  statusLine: {
    fontSize: 14,
    lineHeight: 21,
  },
  historyCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
    marginBottom: 10,
  },
  historyReference: {
    fontSize: 15,
    fontFamily: Platform.select({ ios: 'AvenirNext-DemiBold', default: 'sans-serif-medium' }),
  },
  historyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  footer: {
    gap: 10,
    paddingTop: 8,
  },
  footerText: {
    fontSize: 13,
    lineHeight: 20,
  },
});
