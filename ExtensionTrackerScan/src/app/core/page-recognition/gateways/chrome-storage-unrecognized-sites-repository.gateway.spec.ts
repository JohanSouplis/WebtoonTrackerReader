import {
  UnrecognizedSites,
  UnrecognizedSitesSnapshot,
} from '../domain/unrecognized-sites';
import { ChromeStorageUnrecognizedSitesRepository } from './chrome-storage-unrecognized-sites-repository.gateway';
import {
  FakeChromeStorage,
  installChrome,
} from '../../platform/gateways/fake-chrome.fixture';

describe('ChromeStorageUnrecognizedSitesRepository', () => {
  it('should load the sites it saved, with the names of those already answered', async () => {
    const storage = useStorage({});
    const repository = new ChromeStorageUnrecognizedSitesRepository();

    await repository.save(UnrecognizedSites.restore(SAVED));

    expect((await repository.load()).snapshot()).toEqual(SAVED);
    expect(Object.keys(storage.items)).toEqual(['unrecognized-sites']);
  });

  it.each([undefined, null, 'example-scans.com', { waiting: 'none' }])(
    'should load no site when %j is stored',
    async (stored) => {
      useStorage({ 'unrecognized-sites': stored });

      expect(await loaded()).toEqual({ waiting: [], answeredHosts: [] });
    },
  );

  it('should leave out what it cannot read, and an address that is not on the site it names', async () => {
    useStorage({
      'unrecognized-sites': {
        waiting: [
          'https://example-scans.com/chapter-1',
          { host: 'example-scans.com' },
          { host: 'example-scans.com', chapterUrl: 12 },
          { host: 'example-scans.com', chapterUrl: 'chapter-1' },
          {
            host: 'example-scans.com',
            chapterUrl: 'https://other-scans.com/chapter-1',
          },
          ...SAVED.waiting,
        ],
        answeredHosts: [3, null, 'answered-scans.com'],
      },
    });

    expect(await loaded()).toEqual(SAVED);
  });
});

const SAVED: UnrecognizedSitesSnapshot = {
  waiting: [
    {
      host: 'example-scans.com',
      chapterUrl: 'https://www.example-scans.com/solo/chapter-12?page=3',
    },
  ],
  answeredHosts: ['answered-scans.com'],
};

const loaded = async (): Promise<UnrecognizedSitesSnapshot> =>
  (await new ChromeStorageUnrecognizedSitesRepository().load()).snapshot();

const useStorage = (items: Record<string, unknown>): FakeChromeStorage => {
  const storage = new FakeChromeStorage(items);
  installChrome({ storage: { local: storage } });
  return storage;
};
