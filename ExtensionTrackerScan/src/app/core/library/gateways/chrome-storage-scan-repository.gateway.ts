import { Chapter } from '../../shared-kernel/chapter';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { Rating } from '../domain/rating';
import { ScanLibrary } from '../domain/scan-library';
import { ScanSnapshot } from '../domain/scan-snapshot';
import { ScanRepository } from '../ports/scan-repository.port';
import {
  readingOriginOf,
  StoredReadingOrigin,
  storedOriginOf,
} from './stored-reading-origin';
import { isRecord } from '../../platform/gateways/untrusted-data';

type StoredScan = {
  readonly title: string;
  readonly chapter: string;
  readonly url: string;
  readonly whenWasItRead: string;
  readonly isFavorite: boolean;
  readonly rating?: number;
  readonly seriesUrl?: string;
  readonly aliases?: readonly string[];
  readonly readOn?: StoredReadingOrigin;
};

const isTitle = (stored: unknown): stored is string =>
  typeof stored === 'string' && ScanTitle.isTitle(stored);

const chapterOf = (stored: unknown): number => {
  const chapter = Number(stored);
  return Chapter.isChapter(chapter) ? chapter : 0;
};

const ratingOf = (stored: unknown): number | undefined =>
  typeof stored === 'number' && Rating.isRating(stored) ? stored : undefined;

const aliasesOf = (stored: unknown): string[] | undefined => {
  const aliases = Array.isArray(stored) ? stored.filter(isTitle) : [];
  return aliases.length === 0 ? undefined : aliases;
};

const toSnapshot = (
  title: string,
  stored: Record<string, unknown>,
): ScanSnapshot => ({
  title,
  chapter: chapterOf(stored['chapter']),
  url: String(stored['url']),
  readAt: new Date(String(stored['whenWasItRead'])),
  origin: readingOriginOf(stored['readOn']),
  isFavorite: stored['isFavorite'] === true,
  rating: ratingOf(stored['rating']),
  seriesUrl:
    typeof stored['seriesUrl'] === 'string' ? stored['seriesUrl'] : undefined,
  aliases: aliasesOf(stored['aliases']),
});

const toStored = (snapshot: ScanSnapshot): StoredScan => ({
  title: snapshot.title,
  chapter: String(snapshot.chapter),
  url: snapshot.url,
  whenWasItRead: Number.isNaN(snapshot.readAt.getTime())
    ? ''
    : snapshot.readAt.toString(),
  isFavorite: snapshot.isFavorite,
  rating: snapshot.rating,
  seriesUrl: snapshot.seriesUrl,
  aliases: snapshot.aliases,
  readOn: storedOriginOf(snapshot.origin),
});

export const SCANS_KEY = 'scans';

export class ChromeStorageScanRepository implements ScanRepository {
  async load(): Promise<ScanLibrary> {
    const { [SCANS_KEY]: scans } = await chrome.storage.local.get<
      Record<typeof SCANS_KEY, unknown>
    >({ [SCANS_KEY]: [] });
    return ScanLibrary.restore(
      Array.isArray(scans)
        ? scans
            .filter(isRecord)
            .flatMap((stored) =>
              isTitle(stored['title'])
                ? [toSnapshot(stored['title'], stored)]
                : [],
            )
        : [],
    );
  }

  async save(library: ScanLibrary): Promise<void> {
    await chrome.storage.local.set({
      [SCANS_KEY]: library.snapshot().map(toStored),
    });
  }
}
