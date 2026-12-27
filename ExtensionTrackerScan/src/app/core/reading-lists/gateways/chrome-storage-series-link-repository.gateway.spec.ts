import { SeriesLink } from '../domain/list-sync';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ChromeStorageSeriesLinkRepository } from './chrome-storage-series-link-repository.gateway';
import {
  FakeChromeStorage,
  installChrome,
} from '../../platform/gateways/fake-chrome.fixture';

describe('ChromeStorageSeriesLinkRepository', () => {
  it.each<SeriesLink>([
    { kind: 'linked', mediaId: 105398, settledChapter: 100 },
    { kind: 'not-found', triedAt: new Date('2026-12-24T12:00:00Z') },
  ])(
    'should find the $kind link it saved for a series on this list only',
    async (link) => {
      const storage = useStorage({});
      const repository = new ChromeStorageSeriesLinkRepository();

      await repository.save('anilist', ScanTitle.of('The Solo Leveling'), link);

      const titles = [ScanTitle.of('solo leveling!')];
      expect(await repository.find('anilist', titles)).toEqual(
        new Map([['solo leveling!', link]]),
      );
      expect((await repository.find('myanimelist', titles)).size).toBe(0);
      expect(Object.keys(storage.items)).toEqual([
        'list-link:anilist:solo leveling',
      ]);
    },
  );

  it('should forget every link of one list, renamed series included, and nothing else', async () => {
    const storage = useStorage({
      scans: [],
      'watch:solo leveling': {},
      'list-account:anilist': {},
      'list-link:anilist:solo leveling': LINK,
      'list-link:anilist:solo leveling de': LINK,
      'list-link:myanimelist:solo leveling': LINK,
    });

    await new ChromeStorageSeriesLinkRepository().clear('anilist');

    expect(Object.keys(storage.items)).toEqual([
      'scans',
      'watch:solo leveling',
      'list-account:anilist',
      'list-link:myanimelist:solo leveling',
    ]);
  });

  it.each([
    'linked',
    { kind: 'linked', mediaId: '105398', settledChapter: 100 },
    { kind: 'linked', mediaId: 105398 },
    { kind: 'not-found', triedAt: 'yesterday' },
    { kind: 'lost' },
  ])('should ignore a stored link it cannot read: %j', async (stored) => {
    useStorage({ 'list-link:anilist:solo leveling': stored });

    const links = await new ChromeStorageSeriesLinkRepository().find(
      'anilist',
      [ScanTitle.of('Solo Leveling')],
    );

    expect(links.size).toBe(0);
  });
});

const LINK = { kind: 'linked', mediaId: 105398, settledChapter: 100 };

const useStorage = (items: Record<string, unknown>): FakeChromeStorage => {
  const storage = new FakeChromeStorage(items);
  installChrome({ storage: { local: storage } });
  return storage;
};
