import {
  ListAccount,
  ListAccounts,
  WHOLE_LIBRARY,
} from '../domain/list-account';
import { ListStatus, SeriesCandidate } from '../domain/list-series';
import { SeriesLink } from '../domain/list-sync';
import { ReadingList } from '../domain/reading-lists';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import {
  answerDisclosure,
  TrackingConsent,
} from '../../consent/domain/tracking-consent';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryListAccountRepository } from '../gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemoryReadingList } from '../gateways/in-memory/in-memory-reading-list.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesLinkRepository } from '../gateways/in-memory/in-memory-series-link-repository.gateway';
import { InMemoryTimer } from '../../platform/gateways/in-memory/in-memory-timer.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import {
  aCandidate,
  aConnectedAccount,
  aSession,
  CONNECTED_AT,
} from './reading-lists.fixture';
import { aScan } from '../../library/use-cases/scans.fixture';
import { SyncReadingListsUseCase } from './sync-reading-lists.use-case';

describe('SyncReadingListsUseCase', () => {
  it('should find a series by its title and send the chapter read', async () => {
    const { sync, anilist, linkOf } = setUp({
      scans: [aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Solo Leveling', { mediaId: 105398 })],
    });

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Solo Leveling' },
      { kind: 'save', mediaId: 105398, progress: 100, status: 'reading' },
    ]);
    expect(await linkOf('Solo Leveling')).toEqual({
      kind: 'linked',
      mediaId: 105398,
      settledChapter: 100,
    });
  });

  it.each(['not-asked', 'declined'] as const)(
    'should load no account and contact no list when the tracking consent is %s',
    async (consent) => {
      const { sync, anilist, accounts, linkOf } = setUp({
        consent,
        scans: [aReading('Solo Leveling', 100)],
        anilist: [aCandidate('Solo Leveling')],
      });
      const load = jest.spyOn(accounts, 'load');

      await sync();

      expect(load).not.toHaveBeenCalled();
      expect(anilist.requests).toEqual([]);
      expect(await linkOf('Solo Leveling')).toBeUndefined();
    },
  );

  it.each([
    { state: 'no account', accounts: [] },
    {
      state: 'an interrupted account',
      accounts: [
        [
          'anilist',
          {
            kind: 'interrupted',
            cause: 'session-expired',
            syncsSince: CONNECTED_AT,
          },
        ],
      ],
    },
  ] satisfies { state: string; accounts: [ReadingList, ListAccount][] }[])(
    'should leave the library closed and contact no list when there is $state',
    async ({ accounts }) => {
      const { sync, anilist, scanRepository } = setUp({
        accounts: new Map(accounts),
        scans: [aReading('Solo Leveling', 100)],
        anilist: [aCandidate('Solo Leveling')],
      });
      const load = jest.spyOn(scanRepository, 'load');

      await sync();

      expect(load).not.toHaveBeenCalled();
      expect(anilist.requests).toEqual([]);
    },
  );

  it('should leave alone the account of a list that is not configured', async () => {
    const { sync, anilist, myanimelist } = setUp({
      accounts: BOTH_ACCOUNTS,
      configured: ['anilist'],
      scans: [aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Solo Leveling')],
      myanimelist: [aCandidate('Solo Leveling')],
    });

    await sync();

    expect(anilist.requests).toHaveLength(2);
    expect(myanimelist.requests).toEqual([]);
  });

  it('should send only the chapters read since the account was connected', async () => {
    const { sync, anilist } = setUp({
      scans: [
        aReading('Nano Machine', 40, before(CONNECTED_AT)),
        aReading('Solo Leveling', 100, CONNECTED_AT),
      ],
      anilist: [
        aCandidate('Nano Machine', { mediaId: 1 }),
        aCandidate('Solo Leveling', { mediaId: 2 }),
      ],
    });

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Solo Leveling' },
      { kind: 'save', mediaId: 2, progress: 100, status: 'reading' },
    ]);
  });

  it('should also send the chapters read before the connection when the reader sent the whole library', async () => {
    const { sync, savesOf } = setUp({
      accounts: new Map([
        ['anilist', aConnectedAccount({ syncsSince: WHOLE_LIBRARY })],
      ]),
      scans: [aReading('Nano Machine', 40, before(CONNECTED_AT))],
      anilist: [aCandidate('Nano Machine')],
    });

    await sync();

    expect(savesOf('anilist')).toHaveLength(1);
  });

  it.each`
    chapter | progress
    ${1}    | ${1}
    ${99.5} | ${99}
  `(
    'should send the whole number $progress when chapter $chapter is read',
    async ({ chapter, progress }) => {
      const { sync, savesOf } = setUp({
        scans: [aReading('Solo Leveling', chapter)],
        anilist: [aCandidate('Solo Leveling')],
      });

      await sync();

      expect(savesOf('anilist')).toEqual([
        { kind: 'save', mediaId: 1, progress, status: 'reading' },
      ]);
    },
  );

  it('should not look for a series read below its first chapter', async () => {
    const { sync, anilist } = setUp({
      scans: [aReading('Solo Leveling', 0.5)],
      anilist: [aCandidate('Solo Leveling')],
    });

    await sync();

    expect(anilist.requests).toEqual([]);
  });

  it('should recognize the series by any of its titles', async () => {
    const { sync, savesOf } = setUp({
      scans: [aReading('The Solo-Leveling', 100)],
      anilist: [
        aCandidate('Na Honjaman Level Up', {
          titles: ['Na Honjaman Level Up', '나 혼자만 레벨업', 'Solo Leveling'],
        }),
      ],
    });

    await sync();

    expect(savesOf('anilist')).toHaveLength(1);
  });

  it.each([
    {
      why: 'its title only contains the title read',
      candidates: [aCandidate('Solo Leveling: Ragnarok')],
    },
    {
      why: 'it is a novel',
      candidates: [aCandidate('Solo Leveling', { isNovel: true })],
    },
    {
      why: 'it has fewer chapters than the one read',
      candidates: [aCandidate('Solo Leveling', { totalChapters: 99 })],
    },
    {
      why: 'two series have exactly this title',
      candidates: [
        aCandidate('Solo Leveling', { mediaId: 1 }),
        aCandidate('Solo Leveling', { mediaId: 2 }),
      ],
    },
    {
      why: 'two series nearly have this title and none has it exactly',
      candidates: [
        aCandidate('Solo Levelings', { mediaId: 1 }),
        aCandidate('Leveling Solo', { mediaId: 2 }),
      ],
    },
    { why: 'the list knows no such series', candidates: [] },
  ])(
    'should send nothing and mark the series not found when $why',
    async ({ candidates }) => {
      const { sync, savesOf, linkOf } = setUp({
        scans: [aReading('Solo Leveling', 100)],
        anilist: candidates,
      });

      await sync();

      expect(savesOf('anilist')).toEqual([]);
      expect(await linkOf('Solo Leveling')).toEqual({
        kind: 'not-found',
        triedAt: NOW,
      });
    },
  );

  it.each([
    {
      why: 'the only one with exactly this title',
      other: aCandidate('Leveling Solo', { mediaId: 2 }),
    },
    {
      why: 'the only one that is not a novel',
      other: aCandidate('Solo Leveling', { mediaId: 2, isNovel: true }),
    },
    {
      why: 'the only one with enough chapters',
      other: aCandidate('Solo Leveling', { mediaId: 2, totalChapters: 1 }),
    },
  ])('should pick $why when two series share the title', async ({ other }) => {
    const { sync, savesOf } = setUp({
      scans: [aReading('Solo Leveling', 100)],
      anilist: [
        other,
        aCandidate('Solo Leveling', { mediaId: 3, totalChapters: 201 }),
      ],
    });

    await sync();

    expect(savesOf('anilist')).toEqual([
      { kind: 'save', mediaId: 3, progress: 100, status: 'reading' },
    ]);
  });

  it('should complete the series when the chapter read is its last', async () => {
    const { sync, savesOf } = setUp({
      scans: [aReading('Solo Leveling', 200)],
      anilist: [aCandidate('Solo Leveling', { totalChapters: 200 })],
    });

    await sync();

    expect(savesOf('anilist')).toEqual([
      { kind: 'save', mediaId: 1, progress: 200, status: 'completed' },
    ]);
  });

  it.each(['reading', 'planned', 'paused', 'dropped'] as const)(
    'should move a %s entry forward as reading',
    async (status) => {
      const { sync, savesOf } = setUp({
        scans: [aReading('Solo Leveling', 100)],
        anilist: [listed(99, status)],
      });

      await sync();

      expect(savesOf('anilist')).toEqual([
        { kind: 'save', mediaId: 1, progress: 100, status: 'reading' },
      ]);
    },
  );

  it.each<{ why: string; progress: number; status: ListStatus }>([
    { why: 'is at the same chapter', progress: 100, status: 'reading' },
    { why: 'is further', progress: 150, status: 'reading' },
    { why: 'is completed', progress: 0, status: 'completed' },
    { why: 'is being reread', progress: 3, status: 'rereading' },
  ])(
    'should send nothing and not ask again until the reader advances when the list $why',
    async ({ progress, status }) => {
      const { sync, anilist, linkOf } = setUp({
        scans: [aReading('Solo Leveling', 100)],
        anilist: [listed(progress, status)],
      });

      await sync();
      await sync();

      expect(anilist.requests).toEqual([
        { kind: 'search', title: 'Solo Leveling' },
      ]);
      expect(await linkOf('Solo Leveling')).toEqual({
        kind: 'linked',
        mediaId: 1,
        settledChapter: 100,
      });
    },
  );

  it('should read the entry of a linked series before moving it forward', async () => {
    const { sync, anilist, linkOf } = setUp({
      links: { 'Solo Leveling': linked(100) },
      scans: [aReading('Solo Leveling', 101)],
      anilist: [listed(100, 'reading')],
    });

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'read', mediaId: 1 },
      { kind: 'save', mediaId: 1, progress: 101, status: 'reading' },
    ]);
    expect(await linkOf('Solo Leveling')).toEqual(linked(101));
  });

  it('should send nothing for a linked series read past its known last chapter', async () => {
    const { sync, anilist, linkOf } = setUp({
      links: { 'Solo Leveling': linked(200) },
      scans: [aReading('Solo Leveling', 201)],
      anilist: [aCandidate('Solo Leveling', { totalChapters: 200 })],
    });

    await sync();

    expect(anilist.requests).toEqual([{ kind: 'read', mediaId: 1 }]);
    expect(await linkOf('Solo Leveling')).toEqual(linked(201));
  });

  it.each([100, 100.5, 12])(
    'should ask nothing when chapter %s is read after chapter 100 was settled',
    async (chapter) => {
      const { sync, anilist } = setUp({
        links: { 'Solo Leveling': linked(100) },
        scans: [aReading('Solo Leveling', chapter)],
        anilist: [listed(100, 'reading')],
      });

      await sync();

      expect(anilist.requests).toEqual([]);
    },
  );

  it('should look again for a series that was not found after 30 days', async () => {
    const { sync, anilist } = setUp({
      links: {
        'Nano Machine': {
          kind: 'not-found',
          triedAt: new Date(NOW.getTime() - 30 * DAY_MS + 1),
        },
        'Solo Leveling': {
          kind: 'not-found',
          triedAt: new Date(NOW.getTime() - 30 * DAY_MS),
        },
      },
      scans: [aReading('Nano Machine', 40), aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Nano Machine'), aCandidate('Solo Leveling')],
    });

    await sync();

    expect(searchesOf(anilist)).toEqual(['Solo Leveling']);
  });

  it('should look at once for a series that was not found when the reader renames it', async () => {
    const { sync, anilist, savesOf } = setUp({
      links: { 'Solo Leveling DE': { kind: 'not-found', triedAt: NOW } },
      scans: [
        aReading('Solo Leveling', 100, NOW, { aliases: ['Solo Leveling DE'] }),
      ],
      anilist: [aCandidate('Solo Leveling')],
    });

    await sync();

    expect(searchesOf(anilist)).toEqual(['Solo Leveling']);
    expect(savesOf('anilist')).toHaveLength(1);
  });

  it('should space the requests of a list so that it accepts them', async () => {
    const { sync, timer } = setUp({
      scans: [aReading('Solo Leveling', 100), aReading('Nano Machine', 40)],
      anilist: [
        aCandidate('Solo Leveling', { mediaId: 1 }),
        aCandidate('Nano Machine', { mediaId: 2 }),
      ],
    });

    await sync();

    expect(timer.waits).toHaveLength(3);
    expect(
      Math.min(...timer.waits.map(({ atLeastMs }) => atLeastMs)),
    ).toBeGreaterThanOrEqual(2200);
  });

  it('should send the 40 series read last and leave the others to the next pass', async () => {
    const titles = Array.from({ length: 41 }, (_, index) => `Series${index}`);
    const { sync, anilist } = setUp({
      scans: titles.map((title, index) =>
        aReading(title, 10, new Date(CONNECTED_AT.getTime() + index)),
      ),
      anilist: titles.map((title, mediaId) => aCandidate(title, { mediaId })),
    });

    await sync();
    const firstPass = searchesOf(anilist);
    await sync();

    expect(firstPass).toEqual(titles.slice(1).reverse());
    expect(searchesOf(anilist).slice(40)).toEqual(['Series0']);
  });

  it('should keep the series already settled when the list becomes unavailable and resume at the next pass', async () => {
    const { sync, anilist, accountOf, linkOf } = setUp({
      scans: [
        aReading('Solo Leveling', 100, NOW),
        aReading('Nano Machine', 40, before(NOW)),
      ],
      anilist: [
        aCandidate('Solo Leveling', { mediaId: 1 }),
        aCandidate('Nano Machine', { mediaId: 2 }),
      ],
    });
    anilist.answering = (request) =>
      request.kind === 'save' && request.mediaId === 2
        ? { kind: 'unavailable' }
        : undefined;

    await sync();

    expect(await linkOf('Solo Leveling')).toEqual(linked(100));
    expect(await linkOf('Nano Machine')).toBeUndefined();
    expect(await accountOf('anilist')).toEqual(aConnectedAccount());

    anilist.answering = () => undefined;
    anilist.requests.length = 0;
    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Nano Machine' },
      { kind: 'save', mediaId: 2, progress: 40, status: 'reading' },
    ]);
  });

  it('should ask nothing more of a list that is unavailable', async () => {
    const { sync, anilist } = setUp({
      scans: [aReading('Solo Leveling', 100), aReading('Nano Machine', 40)],
    });
    anilist.answering = () => ({ kind: 'unavailable' });

    await sync();

    expect(anilist.requests).toHaveLength(1);
  });

  it('should interrupt the account and stop when its session is refused', async () => {
    const { sync, anilist, accountOf, linkOf } = setUp({
      scans: [aReading('Solo Leveling', 100), aReading('Nano Machine', 40)],
    });
    anilist.answering = () => ({ kind: 'session-expired' });

    await sync();

    expect(anilist.requests).toHaveLength(1);
    expect(await accountOf('anilist')).toEqual({
      kind: 'interrupted',
      cause: 'session-expired',
      syncsSince: CONNECTED_AT,
    });
    expect(await linkOf('Solo Leveling')).toBeUndefined();
  });

  it.each(['search', 'read', 'save'] as const)(
    'should mark the series not found and go on when its %s is rejected',
    async (kind) => {
      const { sync, anilist, savesOf, linkOf } = setUp({
        links: kind === 'read' ? { 'Solo Leveling': linked(99) } : {},
        scans: [
          aReading('Solo Leveling', 100, NOW),
          aReading('Nano Machine', 40, before(NOW)),
        ],
        anilist: [
          aCandidate('Solo Leveling', { mediaId: 1 }),
          aCandidate('Nano Machine', { mediaId: 2 }),
        ],
      });
      let hasRejected = false;
      anilist.answering = (request) => {
        if (request.kind !== kind || hasRejected) {
          return undefined;
        }
        hasRejected = true;
        return { kind: 'rejected' };
      };

      await sync();

      expect(await linkOf('Solo Leveling')).toEqual({
        kind: 'not-found',
        triedAt: NOW,
      });
      expect(savesOf('anilist')).toContainEqual({
        kind: 'save',
        mediaId: 2,
        progress: 40,
        status: 'reading',
      });
    },
  );

  it.each(['session-expired', 'unavailable'] as const)(
    'should still update MyAnimeList when AniList is %s',
    async (kind) => {
      const { sync, anilist, savesOf } = setUp({
        accounts: BOTH_ACCOUNTS,
        scans: [aReading('Solo Leveling', 100)],
        myanimelist: [aCandidate('Solo Leveling', { mediaId: 121496 })],
      });
      anilist.answering = () => ({ kind });

      await sync();

      expect(savesOf('myanimelist')).toEqual([
        { kind: 'save', mediaId: 121496, progress: 100, status: 'reading' },
      ]);
    },
  );

  it('should finish updating MyAnimeList before failing when AniList breaks', async () => {
    const { sync, anilist, savesOf } = setUp({
      accounts: BOTH_ACCOUNTS,
      scans: [aReading('Solo Leveling', 100)],
      myanimelist: [aCandidate('Solo Leveling')],
    });
    anilist.answering = () => Promise.reject(new Error('storage is full'));

    await expect(sync()).rejects.toThrow('storage is full');

    expect(savesOf('myanimelist')).toHaveLength(1);
  });

  it('should send nothing more and keep no link once the reader disconnects', async () => {
    const { sync, anilist, accounts, linkOf } = setUp({
      scans: [aReading('Solo Leveling', 100), aReading('Nano Machine', 40)],
      anilist: [aCandidate('Solo Leveling')],
    });
    anilist.answering = async () => {
      await accounts.remove('anilist');
      return undefined;
    };

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Solo Leveling' },
    ]);
    expect(await linkOf('Solo Leveling')).toBeUndefined();
  });

  it('should keep no link when the reader disconnects during the last request of a series', async () => {
    const { sync, anilist, accounts, linkOf } = setUp({
      scans: [aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Solo Leveling')],
    });
    anilist.answering = async ({ kind }) => {
      if (kind === 'save') {
        await accounts.remove('anilist');
      }
      return undefined;
    };

    await sync();

    expect(await linkOf('Solo Leveling')).toBeUndefined();
  });

  it('should not bring back an account removed while its session was refused', async () => {
    const { sync, anilist, accounts, accountOf } = setUp({
      scans: [aReading('Solo Leveling', 100)],
    });
    anilist.answering = async () => {
      await accounts.remove('anilist');
      return { kind: 'session-expired' };
    };

    await sync();

    expect(await accountOf('anilist')).toBeUndefined();
  });

  it('should send nothing more of this pass once the reader connects another account', async () => {
    const { sync, anilist, accounts } = setUp({
      scans: [aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Solo Leveling')],
    });
    anilist.answering = async () => {
      await accounts.update('anilist', () =>
        aConnectedAccount({ session: aSession({ accessToken: 'another' }) }),
      );
      return undefined;
    };

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Solo Leveling' },
    ]);
  });

  it('should send nothing more once the reader stops the tracking', async () => {
    const { sync, anilist, trackingConsent } = setUp({
      scans: [aReading('Solo Leveling', 100)],
      anilist: [aCandidate('Solo Leveling')],
    });
    anilist.answering = async () => {
      await trackingConsent.save(answerDisclosure('declined', NOW));
      return undefined;
    };

    await sync();

    expect(anilist.requests).toEqual([
      { kind: 'search', title: 'Solo Leveling' },
    ]);
  });

  it('should renew a session past half of its life and use the new one', async () => {
    const { sync, myanimelist, accountOf } = setUp({
      accounts: new Map([['myanimelist', renewableAccount(HALF_LIFE_AGO)]]),
      scans: [aReading('Solo Leveling', 100)],
      myanimelist: [aCandidate('Solo Leveling')],
    });

    await sync();

    expect(myanimelist.requests[0]).toEqual({
      kind: 'renew',
      refreshToken: 'refresh',
    });
    expect(new Set(myanimelist.usedTokens)).toEqual(
      new Set(['renewed-access']),
    );
    expect(await accountOf('myanimelist')).toEqual({
      kind: 'connected',
      session: {
        accessToken: 'renewed-access',
        refreshToken: 'renewed-refresh',
        obtainedAt: NOW,
        expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
      },
      syncsSince: CONNECTED_AT,
    });
  });

  it('should keep a session that is not at half of its life', async () => {
    const { sync, myanimelist } = setUp({
      accounts: new Map([
        [
          'myanimelist',
          renewableAccount(new Date(HALF_LIFE_AGO.getTime() + 1)),
        ],
      ]),
      scans: [aReading('Solo Leveling', 100)],
      myanimelist: [aCandidate('Solo Leveling')],
    });

    await sync();

    expect(myanimelist.requests[0]).toEqual({
      kind: 'search',
      title: 'Solo Leveling',
    });
    expect(new Set(myanimelist.usedTokens)).toEqual(new Set(['access']));
  });

  it.each(['session-expired', 'rejected'] as const)(
    'should interrupt the account when the renewal of its session is %s',
    async (kind) => {
      const { sync, myanimelist, accountOf } = setUp({
        accounts: new Map([['myanimelist', renewableAccount(HALF_LIFE_AGO)]]),
        scans: [aReading('Solo Leveling', 100)],
        myanimelist: [aCandidate('Solo Leveling')],
      });
      myanimelist.answering = () => ({ kind });

      await sync();

      expect(myanimelist.requests).toHaveLength(1);
      expect(await accountOf('myanimelist')).toMatchObject({
        kind: 'interrupted',
        cause: 'session-expired',
      });
    },
  );

  it('should keep the account and wait for the next pass when its session cannot be renewed yet', async () => {
    const account = renewableAccount(HALF_LIFE_AGO);
    const { sync, myanimelist, accountOf } = setUp({
      accounts: new Map([['myanimelist', account]]),
      scans: [aReading('Solo Leveling', 100)],
      myanimelist: [aCandidate('Solo Leveling')],
    });
    myanimelist.answering = () => ({ kind: 'unavailable' });

    await sync();

    expect(myanimelist.requests).toHaveLength(1);
    expect(await accountOf('myanimelist')).toEqual(account);
  });
});

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-24T12:00:00Z');
const HALF_LIFE_AGO = new Date(NOW.getTime() - 15 * DAY_MS);

const BOTH_ACCOUNTS: ListAccounts = new Map([
  ['anilist', aConnectedAccount()],
  ['myanimelist', aConnectedAccount()],
]);

const before = (date: Date): Date => new Date(date.getTime() - 1);

const aReading = (
  title: string,
  chapter: number,
  readAt = NOW,
  scan: Partial<ScanSnapshot> = {},
): ScanSnapshot => aScan({ title, chapter, readAt, ...scan });

const listed = (progress: number, status: ListStatus): SeriesCandidate =>
  aCandidate('Solo Leveling', { entry: { progress, status } });

const linked = (settledChapter: number): SeriesLink => ({
  kind: 'linked',
  mediaId: 1,
  settledChapter,
});

const renewableAccount = (obtainedAt: Date): ListAccount =>
  aConnectedAccount({
    session: aSession({
      refreshToken: 'refresh',
      obtainedAt,
      expiresAt: new Date(obtainedAt.getTime() + 30 * DAY_MS),
    }),
  });

const searchesOf = (list: InMemoryReadingList): string[] =>
  list.requests.flatMap((request) =>
    request.kind === 'search' ? [request.title] : [],
  );

const setUp = ({
  consent = 'granted',
  accounts = new Map([['anilist', aConnectedAccount()]]),
  configured = ['anilist', 'myanimelist'],
  scans,
  links = {},
  anilist = [],
  myanimelist = [],
}: {
  consent?: TrackingConsent;
  accounts?: ListAccounts;
  configured?: readonly ReadingList[];
  scans: ScanSnapshot[];
  links?: Readonly<Record<string, SeriesLink>>;
  anilist?: readonly SeriesCandidate[];
  myanimelist?: readonly SeriesCandidate[];
}) => {
  const trackingConsent = new InMemoryTrackingConsentRepository(consent);
  const accountRepository = new InMemoryListAccountRepository(accounts);
  const scanRepository = new InMemoryScanRepository(scans);
  const linkRepository = new InMemorySeriesLinkRepository({ anilist: links });
  const lists = {
    anilist: new InMemoryReadingList(anilist),
    myanimelist: new InMemoryReadingList(myanimelist),
  };
  const timer = new InMemoryTimer();
  const syncReadingLists = new SyncReadingListsUseCase(
    trackingConsent,
    accountRepository,
    scanRepository,
    linkRepository,
    new Map(configured.map((list) => [list, lists[list]])),
    timer,
    new FixedClock(NOW),
  );
  return {
    sync: () => syncReadingLists.execute(),
    trackingConsent,
    accounts: accountRepository,
    scanRepository,
    timer,
    ...lists,
    savesOf: (list: ReadingList) =>
      lists[list].requests.filter(({ kind }) => kind === 'save'),
    accountOf: async (list: ReadingList) =>
      (await accountRepository.load()).get(list),
    linkOf: async (title: string) =>
      (await linkRepository.find('anilist', [ScanTitle.of(title)])).get(title),
  };
};
