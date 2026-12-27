import { Cover, Covers, Thumbnail } from '../domain/cover';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { CoverRepository } from '../ports/cover-repository.port';
import { dateOf, isRecord } from '../../platform/gateways/untrusted-data';
import { UpdateQueue } from '../../platform/gateways/update-queue';

type StoredCover =
  | {
      readonly kind: 'found';
      readonly thumbnail: string;
      readonly from: 'page' | 'series-page';
      readonly at: string;
    }
  | { readonly kind: 'missing'; readonly triedAt: string };

export const COVER_KEY_PREFIX = 'cover:';

const keyOf = (title: ScanTitle): string =>
  `${COVER_KEY_PREFIX}${title.seriesKey.value}`;

const toCover = (stored: unknown): Cover | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const thumbnail = Thumbnail.parse(String(stored['thumbnail']));
  const at = dateOf(stored['at']);
  const triedAt = dateOf(stored['triedAt']);
  const from = stored['from'];
  if (
    stored['kind'] === 'found' &&
    thumbnail &&
    at &&
    (from === 'page' || from === 'series-page')
  ) {
    return { kind: 'found', thumbnail, from, at };
  }
  return stored['kind'] === 'missing' && triedAt
    ? { kind: 'missing', triedAt }
    : undefined;
};

const toStored = (cover: Cover): StoredCover =>
  cover.kind === 'found'
    ? {
        kind: 'found',
        thumbnail: cover.thumbnail.dataUrl,
        from: cover.from,
        at: cover.at.toISOString(),
      }
    : { kind: 'missing', triedAt: cover.triedAt.toISOString() };

export class ChromeStorageCoverRepository implements CoverRepository {
  private static readonly updates = new UpdateQueue();

  async find(titles: readonly ScanTitle[]): Promise<Covers> {
    const stored = await chrome.storage.local.get(titles.map(keyOf));
    return new Map(
      titles.flatMap((title) => {
        const cover = toCover(stored[keyOf(title)]);
        return cover ? [[title.value, cover]] : [];
      }),
    );
  }

  update(
    title: ScanTitle,
    change: (stored: Cover | undefined) => Cover,
  ): Promise<void> {
    const key = keyOf(title);
    return ChromeStorageCoverRepository.updates.add(async () => {
      const stored = await chrome.storage.local.get([key]);
      await chrome.storage.local.set({
        [key]: toStored(change(toCover(stored[key]))),
      });
    });
  }

  move(from: ScanTitle, to: ScanTitle): Promise<void> {
    const [fromKey, toKey] = [keyOf(from), keyOf(to)];
    return ChromeStorageCoverRepository.updates.add(async () => {
      const stored = (await chrome.storage.local.get([fromKey]))[fromKey];
      if (fromKey === toKey || stored === undefined) {
        return;
      }
      await chrome.storage.local.set({ [toKey]: stored });
      await chrome.storage.local.remove(fromKey);
    });
  }

  async remove(title: ScanTitle): Promise<void> {
    await chrome.storage.local.remove(keyOf(title));
  }
}
