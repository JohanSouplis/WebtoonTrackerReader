import { SeriesLink, SeriesLinks } from '../domain/list-sync';
import { ReadingList } from '../domain/reading-lists';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { SeriesLinkRepository } from '../ports/series-link-repository.port';

export const SERIES_LINK_KEY_PREFIX = 'list-link:';

const prefixOf = (list: ReadingList): string =>
  `${SERIES_LINK_KEY_PREFIX}${list}:`;

const keyOf = (list: ReadingList, title: ScanTitle): string =>
  `${prefixOf(list)}${title.seriesKey.value}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const linkOf = (stored: unknown): SeriesLink | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const { kind, mediaId, settledChapter, triedAt } = stored;
  if (
    kind === 'linked' &&
    typeof mediaId === 'number' &&
    typeof settledChapter === 'number'
  ) {
    return { kind, mediaId, settledChapter };
  }
  const date = new Date(typeof triedAt === 'string' ? triedAt : NaN);
  return kind === 'not-found' && !Number.isNaN(date.getTime())
    ? { kind, triedAt: date }
    : undefined;
};

export class ChromeStorageSeriesLinkRepository implements SeriesLinkRepository {
  async find(
    list: ReadingList,
    titles: readonly ScanTitle[],
  ): Promise<SeriesLinks> {
    const stored = await chrome.storage.local.get(
      titles.map((title) => keyOf(list, title)),
    );
    return new Map(
      titles.flatMap((title) => {
        const link = linkOf(stored[keyOf(list, title)]);
        return link ? [[title.value, link]] : [];
      }),
    );
  }

  async save(
    list: ReadingList,
    title: ScanTitle,
    link: SeriesLink,
  ): Promise<void> {
    await chrome.storage.local.set({
      [keyOf(list, title)]: JSON.parse(JSON.stringify(link)),
    });
  }

  async clear(list: ReadingList): Promise<void> {
    const stored = await chrome.storage.local.get(null);
    await chrome.storage.local.remove(
      Object.keys(stored).filter((key) => key.startsWith(prefixOf(list))),
    );
  }
}
