import { RECOVERY_VERSION_BASE_URL } from '../constants/verses';
import { RefreshReason, TestamentFilter, VerseDefinition, VerseRecord } from '../types';
import { Platform } from 'react-native';

const chapterCache = new Map<string, string>();

const HTML_ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ldquo;': '"',
  '&rdquo;': '"',
  '&mdash;': '-',
  '&ndash;': '-',
};

export function buildChapterUrl(chapterFile: string) {
  return `${RECOVERY_VERSION_BASE_URL}${chapterFile}`;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeHtmlEntities(value: string) {
  return Object.entries(HTML_ENTITY_MAP).reduce(
    (current, [entity, replacement]) => current.split(entity).join(replacement),
    value
  );
}

function normalizeChapterHtml(html: string) {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|h1|h2|h3|h4|h5|h6|li|section|article|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\r/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\s+:\s+/g, ':')
    .replace(/\s+\./g, '.')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function buildVerseMarkerPattern(definition: VerseDefinition, verseNumber: number) {
  const book = escapeRegExp(definition.bookLabel);
  const chapter = escapeRegExp(String(definition.chapter));
  const verse = escapeRegExp(String(verseNumber));

  return `${book}\\s*${chapter}\\s*:?\\s*${verse}`;
}

function extractVerseText(chapterText: string, definition: VerseDefinition) {
  const currentMarker = buildVerseMarkerPattern(definition, definition.verse);
  const nextMarker = buildVerseMarkerPattern(definition, definition.verse + 1);

  const markerPattern = new RegExp(
    `${currentMarker}\\s+([\\s\\S]*?)(?=${nextMarker}\\s+|‹|«|Recovery Version Website|©)`,
    'i'
  );

  const markerMatch = chapterText.match(markerPattern);
  if (markerMatch?.[1]) {
    return markerMatch[1].trim().replace(/\s+/g, ' ');
  }

  const fallbackPattern = new RegExp(
    `${definition.chapter}\\s*:\\s*${definition.verse}\\s+([\\s\\S]*?)(?=${definition.chapter}\\s*:\\s*${definition.verse + 1}\\s+|‹|«|Recovery Version Website|©)`,
    'i'
  );

  const fallbackMatch = chapterText.match(fallbackPattern);
  if (fallbackMatch?.[1]) {
    return fallbackMatch[1].trim().replace(/\s+/g, ' ');
  }

  throw new Error(`Could not parse ${definition.displayReference} from the Recovery Version page.`);
}

async function getChapterText(chapterFile: string) {
  const cached = chapterCache.get(chapterFile);
  if (cached) {
    return cached;
  }

  const response = await fetch(
    Platform.OS === 'web'
      ? `/.netlify/functions/recovery-chapter?file=${encodeURIComponent(chapterFile)}`
      : buildChapterUrl(chapterFile)
  );
  if (!response.ok) {
    throw new Error(`Recovery Version source returned ${response.status} for ${chapterFile}.`);
  }

  const normalized = normalizeChapterHtml(await response.text());
  chapterCache.set(chapterFile, normalized);
  return normalized;
}

export async function fetchVerseRecord(
  definition: VerseDefinition,
  reason: RefreshReason
): Promise<VerseRecord> {
  const chapterText = await getChapterText(definition.chapterFile);
  const text = extractVerseText(chapterText, definition);

  return {
    ...definition,
    text,
    fetchedAt: new Date().toISOString(),
    sourceUrl: buildChapterUrl(definition.chapterFile),
    reason,
  };
}

export function chooseRandomVerse(
  verseDefinitions: VerseDefinition[],
  filter: TestamentFilter
): VerseDefinition {
  const candidates =
    filter === 'all'
      ? verseDefinitions
      : verseDefinitions.filter((definition) => definition.testament === filter);

  if (!candidates.length) {
    throw new Error('No verses matched the selected testament filter.');
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}
