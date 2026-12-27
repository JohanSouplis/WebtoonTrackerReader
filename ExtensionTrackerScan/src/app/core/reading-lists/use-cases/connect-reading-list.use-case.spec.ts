import { ListAccount, ListAccounts } from '../domain/list-account';
import { ReadingList } from '../domain/reading-lists';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryListAccountRepository } from '../gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemoryListAuthorization } from '../gateways/in-memory/in-memory-list-authorization.gateway';
import { InMemorySeriesLinkRepository } from '../gateways/in-memory/in-memory-series-link-repository.gateway';
import { AuthorizationAnswer } from '../ports/list-authorization.port';
import { ConnectReadingListUseCase } from './connect-reading-list.use-case';
import { aConnectedAccount } from './reading-lists.fixture';

describe('ConnectReadingListUseCase', () => {
  it('should keep the session and send only the chapters read from now on when the reader connects an account', async () => {
    const { connect, accountOf } = setUp();

    await connect('myanimelist');

    expect(await accountOf('myanimelist')).toEqual({
      kind: 'connected',
      session: {
        accessToken: 'access',
        refreshToken: 'refresh',
        obtainedAt: NOW,
        expiresAt: new Date('2026-12-24T13:00:00Z'),
      },
      syncsSince: NOW,
    });
    expect(await accountOf('anilist')).toBeUndefined();
  });

  it('should forget what it knew of the series on this list only, because the account may be another one', async () => {
    const { connect, linkOf } = setUp();

    await connect('anilist');

    expect(await linkOf('anilist')).toBeUndefined();
    expect(await linkOf('myanimelist')).toBeDefined();
  });

  it.each(['session-expired', 'cancelled', 'failed'] as const)(
    'should also send the chapters read meanwhile when the reader connects again after the connection was %s',
    async (cause) => {
      const { connect, accountOf } = setUp({
        accounts: new Map([
          ['anilist', { kind: 'interrupted', cause, syncsSince: LONG_AGO }],
        ]),
      });

      await connect('anilist');

      expect(await accountOf('anilist')).toMatchObject({
        kind: 'connected',
        syncsSince: LONG_AGO,
      });
    },
  );

  it.each(['cancelled', 'failed'] as const)(
    'should remember that the connection was %s, for the reader who opens the popup again',
    async (kind) => {
      const { connect, accountOf, linkOf } = setUp({ answer: { kind } });

      await connect('anilist');

      expect(await accountOf('anilist')).toEqual({
        kind: 'interrupted',
        cause: kind,
      });
      expect(await linkOf('anilist')).toBeDefined();
    },
  );

  it('should remember since when to send the chapters when a new connection fails', async () => {
    const { connect, accountOf } = setUp({
      accounts: new Map([
        [
          'anilist',
          {
            kind: 'interrupted',
            cause: 'session-expired',
            syncsSince: LONG_AGO,
          },
        ],
      ]),
      answer: { kind: 'failed' },
    });

    await connect('anilist');

    expect(await accountOf('anilist')).toEqual({
      kind: 'interrupted',
      cause: 'failed',
      syncsSince: LONG_AGO,
    });
  });

  it('should keep a connected account when another connection to it is cancelled', async () => {
    const account: ListAccount = aConnectedAccount();
    const { connect, accountOf } = setUp({
      accounts: new Map([['anilist', account]]),
      answer: { kind: 'cancelled' },
    });

    await connect('anilist');

    expect(await accountOf('anilist')).toEqual(account);
  });

  it('should connect nothing when the list is not configured', async () => {
    const { connect, accountOf } = setUp({ configured: ['myanimelist'] });

    await connect('anilist');

    expect(await accountOf('anilist')).toBeUndefined();
  });
});

const NOW = new Date('2026-12-24T12:00:00Z');

const LONG_AGO = new Date('2026-11-01T12:00:00Z');

const LINK = { kind: 'linked', mediaId: 1, settledChapter: 100 } as const;

const setUp = ({
  accounts,
  configured = ['anilist', 'myanimelist'],
  answer = {
    kind: 'granted',
    grant: {
      accessToken: 'access',
      refreshToken: 'refresh',
      lifetimeMs: 60 * 60 * 1000,
    },
  },
}: {
  accounts?: ListAccounts;
  configured?: readonly ReadingList[];
  answer?: AuthorizationAnswer;
} = {}) => {
  const accountRepository = new InMemoryListAccountRepository(accounts);
  const linkRepository = new InMemorySeriesLinkRepository({
    anilist: { 'Solo Leveling': LINK },
    myanimelist: { 'Solo Leveling': LINK },
  });
  const connectReadingList = new ConnectReadingListUseCase(
    new Map(
      configured.map((list) => [list, new InMemoryListAuthorization(answer)]),
    ),
    accountRepository,
    linkRepository,
    new FixedClock(NOW),
  );
  return {
    connect: (list: ReadingList) => connectReadingList.execute(list),
    accountOf: async (list: ReadingList) =>
      (await accountRepository.load()).get(list),
    linkOf: async (list: ReadingList) =>
      (await linkRepository.find(list, [ScanTitle.of('Solo Leveling')])).get(
        'Solo Leveling',
      ),
  };
};
