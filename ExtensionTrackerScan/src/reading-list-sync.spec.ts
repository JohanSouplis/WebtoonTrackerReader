import {
  ListAccount,
  WHOLE_LIBRARY,
} from './app/core/reading-lists/domain/list-account';
import { ReadingList } from './app/core/reading-lists/domain/reading-lists';
import { installChrome } from './app/core/platform/gateways/fake-chrome.fixture';
import { InMemoryListAccountRepository } from './app/core/reading-lists/gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemoryListAuthorization } from './app/core/reading-lists/gateways/in-memory/in-memory-list-authorization.gateway';
import { InMemoryReadingList } from './app/core/reading-lists/gateways/in-memory/in-memory-reading-list.gateway';
import { InMemoryScanRepository } from './app/core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesLinkRepository } from './app/core/reading-lists/gateways/in-memory/in-memory-series-link-repository.gateway';
import { InMemoryTrackingConsentRepository } from './app/core/consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { SystemClock } from './app/core/platform/gateways/system-clock.gateway';
import { SystemTimer } from './app/core/platform/gateways/system-timer.gateway';
import { AuthorizationAnswer } from './app/core/reading-lists/ports/list-authorization.port';
import { ConnectReadingListUseCase } from './app/core/reading-lists/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from './app/core/reading-lists/use-cases/disconnect-reading-list.use-case';
import {
  aCandidate,
  aConnectedAccount,
} from './app/core/reading-lists/use-cases/reading-lists.fixture';
import { aScan } from './app/core/library/use-cases/scans.fixture';
import { SendWholeLibraryUseCase } from './app/core/reading-lists/use-cases/send-whole-library.use-case';
import { SyncReadingListsUseCase } from './app/core/reading-lists/use-cases/sync-reading-lists.use-case';
import { watchReadingLists } from './reading-list-sync';

const POPUP = {
  id: 'extension',
  url: 'chrome-extension://extension/index.html?popup',
};

describe('watchReadingLists', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));

  afterEach(() => jest.useRealTimers());

  it('should send a chapter as soon as the library changes', async () => {
    const { change, anilist } = await wakeServiceWorker();
    expect(anilist.requests).toEqual([]);

    change({ scans: {} }, 'local');
    await settle();

    expect(anilist.requests).toContainEqual(SAVED);
  });

  it('should not stir when something else changes', async () => {
    const { change, anilist } = await wakeServiceWorker();

    change({ 'watch:solo leveling': {} }, 'local');
    change({ scans: {} }, 'sync');
    await settle();

    expect(anilist.requests).toEqual([]);
  });

  it('should run a single other pass after the one in progress when the library changes meanwhile', async () => {
    const { change, anilist, scanRepository } = await wakeServiceWorker();
    const load = jest.spyOn(scanRepository, 'load');
    let finishSearch: () => void = () => undefined;
    anilist.answering = ({ kind }) =>
      kind === 'search'
        ? new Promise((resolve) => (finishSearch = () => resolve(undefined)))
        : undefined;

    change({ scans: {} }, 'local');
    await settle();
    change({ scans: {} }, 'local');
    change({ scans: {} }, 'local');
    await settle();
    expect(load).toHaveBeenCalledTimes(1);

    finishSearch();
    await settle();

    expect(load).toHaveBeenCalledTimes(2);
    expect(anilist.requests).toHaveLength(2);
  });

  it('should pass again every 10 minutes while an account is connected', async () => {
    const { alarms, ring, anilist } = await wakeServiceWorker();

    expect([...alarms]).toEqual([
      ['sync-reading-lists', { delayInMinutes: 10, periodInMinutes: 10 }],
    ]);
    ring('another-alarm');
    await settle();
    expect(anilist.requests).toEqual([]);
    ring('sync-reading-lists');
    await settle();

    expect(anilist.requests).toContainEqual(SAVED);
  });

  it('should not push back the alarm when the service worker wakes up again', async () => {
    const { created } = await wakeServiceWorker({
      alarms: new Map([['sync-reading-lists', {}]]),
    });

    expect(created).toEqual([]);
  });

  it.each([
    { who: 'connected no account', account: null },
    {
      who: 'has to connect the account again',
      account: { kind: 'interrupted', cause: 'session-expired' } as const,
    },
  ])('should set no alarm for a reader who $who', async ({ account }) => {
    const { alarms } = await wakeServiceWorker({ account });

    expect(alarms.size).toBe(0);
  });

  it('should connect the account, answer the page and set the alarm when the popup asks', async () => {
    const { send, accountOf, alarms } = await wakeServiceWorker({
      account: null,
    });

    const answer = send(
      { kind: 'connect-reading-list', list: 'anilist' },
      POPUP,
    );
    await settle();

    expect(answer.isPending).toBe(true);
    expect(answer.count).toBe(1);
    expect(await accountOf('anilist')).toMatchObject({ kind: 'connected' });
    expect(alarms.has('sync-reading-lists')).toBe(true);
  });

  it('should open a single sign-in when the reader clicks twice', async () => {
    let signIns = 0;
    const { send } = await wakeServiceWorker({
      account: null,
      authorize: async () => {
        signIns += 1;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return { kind: 'cancelled' };
      },
    });

    send({ kind: 'connect-reading-list', list: 'anilist' }, POPUP);
    send({ kind: 'connect-reading-list', list: 'anilist' }, POPUP);
    await settle();
    expect(signIns).toBe(1);

    send({ kind: 'connect-reading-list', list: 'anilist' }, POPUP);
    await settle();
    expect(signIns).toBe(2);
  });

  it('should send the whole library as soon as the reader asks for it', async () => {
    const { send, accountOf, anilist } = await wakeServiceWorker({
      readAt: LONG_AGO,
    });

    send({ kind: 'send-whole-library', list: 'anilist' }, POPUP);
    await settle();

    expect(await accountOf('anilist')).toMatchObject({
      syncsSince: WHOLE_LIBRARY,
    });
    expect(anilist.requests).toContainEqual(SAVED);
  });

  it('should delete the account and stop the alarm when the reader disconnects', async () => {
    const { send, accountOf, alarms, change, anilist } =
      await wakeServiceWorker();

    send({ kind: 'disconnect-reading-list', list: 'anilist' }, POPUP);
    await settle();
    change({ scans: {} }, 'local');
    await settle();

    expect(await accountOf('anilist')).toBeUndefined();
    expect(alarms.size).toBe(0);
    expect(anilist.requests).toEqual([]);
  });

  it.each([
    {
      who: 'a content script',
      sender: { id: 'extension', url: 'https://scans.org/' },
    },
    {
      who: 'a site that imitates its address',
      sender: {
        id: 'extension',
        url: 'https://scans.org/chrome-extension://extension/',
      },
    },
    {
      who: 'another extension',
      sender: { ...POPUP, id: 'other' },
    },
    { who: 'a sender without address', sender: { id: 'extension' } },
  ])('should ignore the requests of $who', async ({ sender }) => {
    const { send, accountOf } = await wakeServiceWorker();

    const answer = send(
      { kind: 'disconnect-reading-list', list: 'anilist' },
      sender,
    );
    await settle();

    expect(answer).toEqual({ isPending: false, count: 0 });
    expect(await accountOf('anilist')).toBeDefined();
  });

  it.each([
    undefined,
    'connect-reading-list',
    { kind: 'connect-reading-list' },
    { kind: 'connect-reading-list', list: 'kitsu' },
    { kind: 'backfill-covers', list: 'anilist' },
  ])('should leave the message %j to the others', async (message) => {
    const { send } = await wakeServiceWorker();

    expect(send(message, POPUP).isPending).toBe(false);
  });
});

const NOW = new Date('2026-12-24T12:00:00Z');

const LONG_AGO = new Date('2025-01-01T12:00:00Z');

const SAVED = { kind: 'save', mediaId: 1, progress: 100, status: 'reading' };

type Listener = (...values: unknown[]) => unknown;

const settle = () => jest.advanceTimersByTimeAsync(5000);

const anEvent = () => {
  const listeners: Listener[] = [];
  return {
    addListener: (listener: Listener) => listeners.push(listener),
    emit: (...values: unknown[]) =>
      listeners.map((listener) => listener(...values)),
  };
};

const wakeServiceWorker = async ({
  account = aConnectedAccount(),
  readAt = NOW,
  alarms = new Map(),
  authorize,
}: {
  account?: ListAccount | null;
  readAt?: Date;
  alarms?: Map<string, object>;
  authorize?: () => Promise<AuthorizationAnswer>;
} = {}) => {
  const onMessage = anEvent();
  const onAlarm = anEvent();
  const onChanged = anEvent();
  const created: string[] = [];
  installChrome({
    runtime: {
      id: 'extension',
      getURL: (path: string) => `chrome-extension://extension/${path}`,
      onMessage,
    },
    alarms: {
      onAlarm,
      get: async (name: string) => alarms.get(name),
      create: async (name: string, alarm: object) => {
        created.push(name);
        alarms.set(name, alarm);
      },
      clear: async (name: string) => alarms.delete(name),
    },
    storage: { onChanged },
  });
  const accounts = new InMemoryListAccountRepository(
    new Map(account ? [['anilist', account]] : []),
  );
  const links = new InMemorySeriesLinkRepository();
  const scanRepository = new InMemoryScanRepository([
    aScan({ title: 'Solo Leveling', chapter: 100, readAt }),
  ]);
  const anilist = new InMemoryReadingList([aCandidate('Solo Leveling')]);
  watchReadingLists(
    {
      'connect-reading-list': new ConnectReadingListUseCase(
        new Map([
          [
            'anilist',
            authorize ? { authorize } : new InMemoryListAuthorization(),
          ],
        ]),
        accounts,
        links,
        new SystemClock(),
      ),
      'disconnect-reading-list': new DisconnectReadingListUseCase(
        accounts,
        links,
      ),
      'send-whole-library': new SendWholeLibraryUseCase(accounts),
    },
    new SyncReadingListsUseCase(
      new InMemoryTrackingConsentRepository('granted'),
      accounts,
      scanRepository,
      links,
      new Map([['anilist', anilist]]),
      new SystemTimer(),
      new SystemClock(),
    ),
    accounts,
  );
  await settle();
  return {
    anilist,
    scanRepository,
    alarms,
    created,
    change: onChanged.emit,
    ring: (name: string) => onAlarm.emit({ name }),
    send: (message: unknown, sender: object) => {
      const answer = { isPending: false, count: 0 };
      answer.isPending = onMessage
        .emit(message, sender, () => {
          answer.count += 1;
        })
        .includes(true);
      return answer;
    },
    accountOf: async (list: ReadingList) => (await accounts.load()).get(list),
  };
};
