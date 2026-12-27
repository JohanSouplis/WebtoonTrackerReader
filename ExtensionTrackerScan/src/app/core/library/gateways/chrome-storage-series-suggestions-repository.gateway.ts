import { Chapter } from '../../shared-kernel/chapter';
import { ScanTitle } from '../../shared-kernel/scan-title';
import {
  HostTrustSnapshot,
  PendingSeriesSnapshot,
  SeriesSuggestions,
  SuggestionSource,
} from '../domain/series-suggestions';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { readingOriginOf, storedOriginOf } from './stored-reading-origin';
import { dateOf, isRecord } from '../../platform/gateways/untrusted-data';

export const SERIES_SUGGESTIONS_KEY = 'series-suggestions';

const SOURCES: readonly SuggestionSource[] = ['page', 'history'];

const recordsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

const countOf = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;

const toPending = (
  stored: Record<string, unknown>,
): PendingSeriesSnapshot[] => {
  const { title, chapter, url, host, seriesUrl } = stored;
  const seenAt = dateOf(stored['seenAt']);
  const source = SOURCES.find((known) => known === stored['source']);
  return typeof title === 'string' &&
    ScanTitle.isTitle(title) &&
    typeof chapter === 'number' &&
    Chapter.isChapter(chapter) &&
    typeof url === 'string' &&
    typeof host === 'string' &&
    seenAt &&
    source
    ? [
        {
          title,
          chapter,
          url,
          host,
          seenAt,
          origin: readingOriginOf(stored['readOn']),
          source,
          ...(typeof seriesUrl === 'string' ? { seriesUrl } : {}),
        },
      ]
    : [];
};

const toHostTrust = (stored: Record<string, unknown>): HostTrustSnapshot[] => {
  const { host, dismissedTitles } = stored;
  return typeof host === 'string'
    ? [
        {
          host,
          confirmedInARow: countOf(stored['confirmedInARow']),
          dismissedInARow: countOf(stored['dismissedInARow']),
          dismissedTitles: Array.isArray(dismissedTitles)
            ? dismissedTitles.filter(
                (title): title is string => typeof title === 'string',
              )
            : [],
        },
      ]
    : [];
};

export class ChromeStorageSeriesSuggestionsRepository implements SeriesSuggestionsRepository {
  async load(): Promise<SeriesSuggestions> {
    const { [SERIES_SUGGESTIONS_KEY]: stored } = await chrome.storage.local.get(
      [SERIES_SUGGESTIONS_KEY],
    );
    const suggestions = isRecord(stored) ? stored : {};
    return SeriesSuggestions.restore({
      pending: recordsOf(suggestions['pending']).flatMap(toPending),
      hosts: recordsOf(suggestions['hosts']).flatMap(toHostTrust),
    });
  }

  async save(suggestions: SeriesSuggestions): Promise<void> {
    const { pending, hosts } = suggestions.snapshot();
    await chrome.storage.local.set({
      [SERIES_SUGGESTIONS_KEY]: {
        pending: pending.map(({ origin, ...series }) => ({
          ...series,
          seenAt: series.seenAt.toISOString(),
          readOn: storedOriginOf(origin),
        })),
        hosts,
      },
    });
  }
}
