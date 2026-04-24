import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  FAVORITES_LIMIT,
  HISTORY_LIMIT,
  STORAGE_KEY,
} from '../constants/verses';
import { PersistedState, TestamentFilter, VerseRecord } from '../types';

export const EMPTY_STATE: PersistedState = {
  currentVerse: null,
  history: [],
  favorites: [],
  filter: 'all',
  lastRefreshAt: null,
};

function uniqueById(records: VerseRecord[]) {
  const map = new Map<string, VerseRecord>();
  for (const record of records) {
    if (!map.has(record.id)) {
      map.set(record.id, record);
    }
  }
  return [...map.values()];
}

export async function loadPersistedState(): Promise<PersistedState> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return EMPTY_STATE;
  }

  try {
    return {
      ...EMPTY_STATE,
      ...JSON.parse(raw),
    } as PersistedState;
  } catch {
    return EMPTY_STATE;
  }
}

export async function savePersistedState(state: PersistedState) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function applyVerseToState(state: PersistedState, verse: VerseRecord): PersistedState {
  return {
    ...state,
    currentVerse: verse,
    history: [verse, ...state.history].slice(0, HISTORY_LIMIT),
    favorites: uniqueById(
      state.favorites.map((favorite) => (favorite.id === verse.id ? verse : favorite))
    ).slice(0, FAVORITES_LIMIT),
    lastRefreshAt: verse.fetchedAt,
  };
}

export function toggleFavoriteInState(
  state: PersistedState,
  verse: VerseRecord
): PersistedState {
  const exists = state.favorites.some((favorite) => favorite.id === verse.id);
  return {
    ...state,
    favorites: exists
      ? state.favorites.filter((favorite) => favorite.id !== verse.id)
      : [verse, ...state.favorites].slice(0, FAVORITES_LIMIT),
  };
}

export function setFilterInState(
  state: PersistedState,
  filter: TestamentFilter
): PersistedState {
  return {
    ...state,
    filter,
  };
}

export function setCurrentVerseInState(
  state: PersistedState,
  verse: VerseRecord
): PersistedState {
  return {
    ...state,
    currentVerse: verse,
  };
}
