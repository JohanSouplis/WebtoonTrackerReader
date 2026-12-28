import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { UnrecognizedSitesSnapshot } from '../domain/unrecognized-sites';
import { InMemoryUnrecognizedSitesRepository } from '../gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { DismissUnrecognizedSiteUseCase } from './dismiss-unrecognized-site.use-case';

describe('DismissUnrecognizedSiteUseCase', () => {
  it('should stop offering the site for good and keep only its name when the reader dismisses it', async () => {
    const { dismissUnrecognizedSite, unrecognizedSites } = setUp({
      waiting: [EXAMPLE, OTHER],
      answeredHosts: ['answered-scans.com'],
    });

    await dismissUnrecognizedSite.execute(EXAMPLE.host);

    expect(await unrecognizedSites()).toEqual({
      waiting: [OTHER],
      answeredHosts: [EXAMPLE.host, 'answered-scans.com'],
    });
  });

  it('should remember the last 100 sites answered when the reader dismisses one more', async () => {
    const answeredHosts = Array.from(
      { length: 100 },
      (_, index) => `site-${index}.com`,
    );
    const { dismissUnrecognizedSite, unrecognizedSites } = setUp({
      waiting: [EXAMPLE],
      answeredHosts,
    });

    await dismissUnrecognizedSite.execute(EXAMPLE.host);

    expect((await unrecognizedSites()).answeredHosts).toEqual([
      EXAMPLE.host,
      ...answeredHosts.slice(0, 99),
    ]);
  });

  it('should remember a site once when the reader dismisses it twice', async () => {
    const { dismissUnrecognizedSite, unrecognizedSites } = setUp({
      waiting: [EXAMPLE],
      answeredHosts: [],
    });

    await dismissUnrecognizedSite.execute(EXAMPLE.host);
    await dismissUnrecognizedSite.execute(EXAMPLE.host);

    expect(await unrecognizedSites()).toEqual({
      waiting: [],
      answeredHosts: [EXAMPLE.host],
    });
  });
});

const EXAMPLE = {
  host: 'example-scans.com',
  chapterUrl: 'https://example-scans.com/series/solo/chapter-12',
};

const OTHER = {
  host: 'other-scans.com',
  chapterUrl: 'https://other-scans.com/chapter-1',
};

const setUp = (snapshot: UnrecognizedSitesSnapshot) => {
  const unrecognizedSitesRepository = new InMemoryUnrecognizedSitesRepository(
    snapshot,
  );
  return {
    unrecognizedSites: async () =>
      (await unrecognizedSitesRepository.load()).snapshot(),
    dismissUnrecognizedSite: new DismissUnrecognizedSiteUseCase(
      unrecognizedSitesRepository,
      new InMemoryTransactionPerformer(),
    ),
  };
};
