import { ListAccount, wholeLibraryWanted } from '../domain/list-account';
import { ChromeStorageListAccountRepository } from './chrome-storage-list-account-repository.gateway';
import {
  FakeChromeStorage,
  installChrome,
} from '../../platform/gateways/fake-chrome.fixture';

const AT = new Date('2026-12-24T12:00:00Z');

const LATER = new Date('2027-12-24T12:00:00Z');

const STORED = {
  kind: 'connected',
  session: {
    accessToken: 'access',
    obtainedAt: AT.toISOString(),
    expiresAt: LATER.toISOString(),
  },
  syncsSince: AT.toISOString(),
};

describe('ChromeStorageListAccountRepository', () => {
  it.each<{ what: string; account: ListAccount }>([
    {
      what: 'a session that renews itself',
      account: {
        kind: 'connected',
        session: {
          accessToken: 'access',
          refreshToken: 'refresh',
          obtainedAt: AT,
          expiresAt: LATER,
        },
        syncsSince: AT,
      },
    },
    {
      what: 'a session that does not',
      account: {
        kind: 'connected',
        session: { accessToken: 'access', obtainedAt: AT, expiresAt: LATER },
        syncsSince: AT,
      },
    },
    {
      what: 'an ended session',
      account: {
        kind: 'interrupted',
        cause: 'session-expired',
        syncsSince: AT,
      },
    },
    {
      what: 'a first connection that was cancelled',
      account: { kind: 'interrupted', cause: 'cancelled' },
    },
  ])('should load $what as it was saved', async ({ account }) => {
    const storage = useStorage({});
    const repository = new ChromeStorageListAccountRepository();

    await repository.update('myanimelist', () => account);

    expect(await repository.load()).toEqual(
      new Map([['myanimelist', account]]),
    );
    expect(Object.keys(storage.items)).toEqual(['list-account:myanimelist']);
  });

  it('should keep both changes when two arrive together', async () => {
    useStorage({ 'list-account:anilist': STORED });
    const repository = new ChromeStorageListAccountRepository();
    const session = { accessToken: 'new', obtainedAt: AT, expiresAt: LATER };

    await Promise.all([
      repository.update('anilist', (stored) =>
        stored?.kind === 'connected' ? { ...stored, session } : stored,
      ),
      new ChromeStorageListAccountRepository().update(
        'anilist',
        wholeLibraryWanted,
      ),
    ]);

    expect((await repository.load()).get('anilist')).toEqual({
      kind: 'connected',
      session,
      syncsSince: new Date(0),
    });
  });

  it('should delete the account of one list', async () => {
    const storage = useStorage({
      'list-account:anilist': STORED,
      'list-account:myanimelist': STORED,
    });

    await new ChromeStorageListAccountRepository().remove('anilist');

    expect(Object.keys(storage.items)).toEqual(['list-account:myanimelist']);
  });

  it('should save nothing when there is no account to change', async () => {
    const storage = useStorage({});

    await new ChromeStorageListAccountRepository().update(
      'anilist',
      wholeLibraryWanted,
    );

    expect(storage.items).toEqual({});
  });

  it.each([
    { what: 'a text', stored: 'connected' },
    { what: 'no session', stored: { ...STORED, session: undefined } },
    {
      what: 'no token',
      stored: { ...STORED, session: { ...STORED.session, accessToken: 1 } },
    },
    {
      what: 'no expiry',
      stored: { ...STORED, session: { ...STORED.session, expiresAt: 'soon' } },
    },
    {
      what: 'no date to send the chapters from',
      stored: { ...STORED, syncsSince: undefined },
    },
    {
      what: 'an unknown cause',
      stored: { kind: 'interrupted', cause: 'bored' },
    },
  ])(
    'should read a stored account with $what as not connected',
    async ({ stored }) => {
      useStorage({ 'list-account:anilist': stored });

      expect(await new ChromeStorageListAccountRepository().load()).toEqual(
        new Map(),
      );
    },
  );
});

const useStorage = (items: Record<string, unknown>): FakeChromeStorage => {
  const storage = new FakeChromeStorage(items);
  installChrome({ storage: { local: storage } });
  return storage;
};
