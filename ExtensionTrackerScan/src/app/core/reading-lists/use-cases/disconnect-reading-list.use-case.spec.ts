import { ReadingList } from '../domain/reading-lists';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { InMemoryListAccountRepository } from '../gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemorySeriesLinkRepository } from '../gateways/in-memory/in-memory-series-link-repository.gateway';
import { DisconnectReadingListUseCase } from './disconnect-reading-list.use-case';
import { aConnectedAccount } from './reading-lists.fixture';

describe('DisconnectReadingListUseCase', () => {
  it('should delete the account and the links of the list, and nothing of the other list', async () => {
    const accounts = new InMemoryListAccountRepository(
      new Map([
        ['anilist', aConnectedAccount()],
        ['myanimelist', aConnectedAccount()],
      ]),
    );
    const links = new InMemorySeriesLinkRepository({
      anilist: { 'Solo Leveling': LINK },
      myanimelist: { 'Solo Leveling': LINK },
    });
    const linksOf = (list: ReadingList) =>
      links.find(list, [ScanTitle.of('Solo Leveling')]);

    await new DisconnectReadingListUseCase(accounts, links).execute('anilist');

    expect([...(await accounts.load()).keys()]).toEqual(['myanimelist']);
    expect((await linksOf('anilist')).size).toBe(0);
    expect((await linksOf('myanimelist')).size).toBe(1);
  });
});

const LINK = { kind: 'linked', mediaId: 1, settledChapter: 100 } as const;
