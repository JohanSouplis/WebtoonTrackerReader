import { ListAccount } from '../../../../core/reading-lists/domain/list-account';
import { SeriesLink } from '../../../../core/reading-lists/domain/list-sync';
import { READING_LISTS } from '../../../../core/reading-lists/domain/reading-lists';
import { ScanSnapshot } from '../../../../core/library/domain/scan-snapshot';
import {
  aConnectedAccount,
  CONNECTED_AT,
} from '../../../../core/reading-lists/use-cases/reading-lists.fixture';
import { aScan } from '../../../../core/library/use-cases/scans.fixture';
import { ReadingListView, readingListViewsOf } from './reading-list-view.vm';

const NOW = new Date('2026-12-24T12:00:00Z');

describe('readingListViewsOf', () => {
  it('should show every offered list, with what it knows of each', () => {
    const views = readingListViewsOf(
      READING_LISTS,
      {
        accounts: new Map([['myanimelist', aConnectedAccount()]]),
        links: new Map(),
        scans: [],
      },
      NOW,
    );

    expect(views).toEqual([
      {
        id: 'anilist',
        name: 'AniList',
        kind: 'to-connect',
        status: 'Not connected.',
      },
      {
        id: 'myanimelist',
        name: 'MyAnimeList',
        kind: 'connected',
        progress: 'The next chapter you read goes to MyAnimeList.',
        notFoundTitles: [],
        sendsWholeLibrary: false,
      },
    ]);
  });

  it.each([
    {
      why: 'the reader closed the sign-in window',
      account: { kind: 'interrupted', cause: 'cancelled' },
      shown: { kind: 'to-connect', status: 'The connection was cancelled.' },
    },
    {
      why: 'the first connection failed',
      account: { kind: 'interrupted', cause: 'failed' },
      shown: {
        kind: 'to-connect',
        status: 'The connection failed. Try again.',
      },
    },
    {
      why: 'the session ended',
      account: {
        kind: 'interrupted',
        cause: 'session-expired',
        syncsSince: CONNECTED_AT,
      },
      shown: {
        kind: 'to-reconnect',
        status: 'Your AniList session has ended, so nothing is sent.',
      },
    },
    {
      why: 'the reader gave up connecting again',
      account: {
        kind: 'interrupted',
        cause: 'cancelled',
        syncsSince: CONNECTED_AT,
      },
      shown: {
        kind: 'to-reconnect',
        status: 'The connection was cancelled.',
      },
    },
  ] satisfies { why: string; account: ListAccount; shown: object }[])(
    'should say what to do when $why',
    ({ account, shown }) => {
      expect(aniListView(account)).toEqual({
        id: 'anilist',
        name: 'AniList',
        ...shown,
      });
    },
  );

  it('should count the series synced and those still to send, and list those not found', () => {
    const view = aniListView(
      aConnectedAccount(),
      [
        scanAt({ title: 'Synced', chapter: 10 }),
        scanAt({ title: 'Read further', chapter: 11 }),
        scanAt({ title: 'New here', chapter: 1 }),
        scanAt({ title: 'Unknown there', chapter: 5 }),
        scanAt({ title: 'Unknown for 30 days', chapter: 5 }),
        scanAt({ title: 'Read before', chapter: 5, readAt: LONG_AGO }),
        scanAt({ title: 'Only a prologue', chapter: 0 }),
      ],
      {
        Synced: { kind: 'linked', mediaId: 1, settledChapter: 10 },
        'Read further': { kind: 'linked', mediaId: 2, settledChapter: 10 },
        'Unknown there': { kind: 'not-found', triedAt: CONNECTED_AT },
        'Unknown for 30 days': { kind: 'not-found', triedAt: LONG_AGO },
      },
    );

    expect(view).toMatchObject({
      progress: '1 series synced, 3 to send.',
      notFoundTitles: ['Unknown there'],
    });
  });

  it('should only count the series synced when all of them are', () => {
    expect(
      aniListView(aConnectedAccount(), [scanAt({ title: 'Synced' })], {
        Synced: { kind: 'linked', mediaId: 1, settledChapter: 10 },
      }),
    ).toMatchObject({ progress: '1 series synced.' });
  });

  it('should list the series not found in alphabetical order', () => {
    const notFound: SeriesLink = { kind: 'not-found', triedAt: CONNECTED_AT };

    expect(
      aniListView(
        aConnectedAccount(),
        [
          scanAt({ title: 'Nano Machine' }),
          scanAt({ title: 'Absolute Sword' }),
        ],
        { 'Nano Machine': notFound, 'Absolute Sword': notFound },
      ),
    ).toMatchObject({ notFoundTitles: ['Absolute Sword', 'Nano Machine'] });
  });

  it('should say that the whole library is sent once the reader asked for it', () => {
    expect(
      aniListView(aConnectedAccount({ syncsSince: new Date(0) }), [
        scanAt({ title: 'Read before', readAt: LONG_AGO }),
      ]),
    ).toMatchObject({
      sendsWholeLibrary: true,
      progress: '0 series synced, 1 to send.',
    });
  });
});

const LONG_AGO = new Date('2026-01-01T12:00:00Z');

const scanAt = (scan: Partial<ScanSnapshot>) =>
  aScan({ chapter: 10, readAt: NOW, ...scan });

const aniListView = (
  account: ListAccount,
  scans: readonly ScanSnapshot[] = [],
  links: Record<string, SeriesLink> = {},
): ReadingListView | undefined =>
  readingListViewsOf(
    READING_LISTS,
    {
      accounts: new Map([['anilist', account]]),
      links: new Map([['anilist', new Map(Object.entries(links))]]),
      scans,
    },
    NOW,
  )[0];
