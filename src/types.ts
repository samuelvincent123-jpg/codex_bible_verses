export type Testament = 'old' | 'new';
export type TestamentFilter = 'all' | Testament;
export type RefreshReason =
  | 'initial'
  | 'manual'
  | 'foregroundTimer'
  | 'backgroundTask'
  | 'filterChange'
  | 'historySelect'
  | 'favoriteSelect';

export type VerseDefinition = {
  id: string;
  testament: Testament;
  bookLabel: string;
  chapter: number;
  verse: number;
  chapterFile: string;
  displayReference: string;
};

export type VerseRecord = VerseDefinition & {
  text: string;
  fetchedAt: string;
  sourceUrl: string;
  reason: RefreshReason;
};

export type PersistedState = {
  currentVerse: VerseRecord | null;
  history: VerseRecord[];
  favorites: VerseRecord[];
  filter: TestamentFilter;
  lastRefreshAt: string | null;
};

export type WidgetVersePayload = {
  reference: string;
  text: string;
  testament: string;
  updatedAt: string;
};
