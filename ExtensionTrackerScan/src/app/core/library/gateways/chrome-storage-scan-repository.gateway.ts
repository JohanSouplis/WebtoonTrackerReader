import { ScanLibrary } from '../domain/scan-library';
import { ScanSnapshot } from '../domain/scan-snapshot';
import { ScanRepository } from '../ports/scan-repository.port';
import {
  readingOriginOf,
  StoredReadingOrigin,
  storedOriginOf,
} from './stored-reading-origin';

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const aliasesOf = (stored: unknown): string[] | undefined => {
  const aliases = Array.isArray(stored)
    ? stored.filter((alias): alias is string => typeof alias === 'string')
    : [];
  return aliases.length === 0 ? undefined : aliases;
};

const toSnapshot = (stored: Record<string, unknown>): ScanSnapshot => ({
  title: String(stored['title']),
  chapter: Number(stored['chapter']),
  url: String(stored['url']),
  readAt: new Date(String(stored['whenWasItRead'])),
  origin: readingOriginOf(stored['readOn']),
  isFavorite: stored['isFavorite'] === true,
  rating: typeof stored['rating'] === 'number' ? stored['rating'] : undefined,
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
      Array.isArray(scans) ? scans.filter(isRecord).map(toSnapshot) : [],
    );
  }

  async save(library: ScanLibrary): Promise<void> {
    await chrome.storage.local.set({
      [SCANS_KEY]: library.snapshot().map(toStored),
    });
  }
}
