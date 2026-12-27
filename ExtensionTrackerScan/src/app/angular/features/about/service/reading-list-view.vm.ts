import {
  ConnectedAccount,
  Interruption,
  ListAccount,
  ListAccounts,
  WHOLE_LIBRARY,
} from '../../../../core/reading-lists/domain/list-account';
import {
  seriesDue,
  SeriesLinks,
} from '../../../../core/reading-lists/domain/list-sync';
import {
  ReadingList,
  ReadingListRegistration,
} from '../../../../core/reading-lists/domain/reading-lists';
import { ScanSnapshot } from '../../../../core/library/domain/scan-snapshot';

type AccountView =
  | {
      readonly kind: 'to-connect' | 'to-reconnect';
      readonly status: string;
    }
  | {
      readonly kind: 'connected';
      readonly progress: string;
      readonly notFoundTitles: readonly string[];
      readonly sendsWholeLibrary: boolean;
    };

export type ReadingListView = {
  readonly id: ReadingList;
  readonly name: string;
} & AccountView;

export type ReadingListsState = {
  readonly accounts: ListAccounts;
  readonly links: ReadonlyMap<ReadingList, SeriesLinks>;
  readonly scans: readonly ScanSnapshot[];
};

const statusOf = (cause: Interruption, name: string): string => {
  switch (cause) {
    case 'session-expired':
      return `Your ${name} session has ended, so nothing is sent.`;
    case 'cancelled':
      return 'The connection was cancelled.';
    case 'failed':
      return 'The connection failed. Try again.';
  }
};

const progressOf = (synced: number, toSend: number, name: string): string => {
  if (toSend > 0) {
    return `${synced} series synced, ${toSend} to send.`;
  }
  return synced > 0
    ? `${synced} series synced.`
    : `The next chapter you read goes to ${name}.`;
};

const connectedView = (
  { syncsSince }: ConnectedAccount,
  links: SeriesLinks,
  scans: readonly ScanSnapshot[],
  name: string,
  now: Date,
): AccountView => {
  const toSend = new Set(
    seriesDue(scans, links, syncsSince, now).map(({ title }) => title.value),
  );
  const settled = [...links].filter(([title]) => !toSend.has(title));
  const synced = settled.filter(([, { kind }]) => kind === 'linked');
  return {
    kind: 'connected',
    progress: progressOf(synced.length, toSend.size, name),
    notFoundTitles: settled
      .filter(([, { kind }]) => kind === 'not-found')
      .map(([title]) => title)
      .sort((a, b) => a.localeCompare(b)),
    sendsWholeLibrary: syncsSince.getTime() === WHOLE_LIBRARY.getTime(),
  };
};

const accountView = (
  account: ListAccount | undefined,
  links: SeriesLinks,
  scans: readonly ScanSnapshot[],
  name: string,
  now: Date,
): AccountView => {
  switch (account?.kind) {
    case 'connected':
      return connectedView(account, links, scans, name, now);
    case 'interrupted':
      return {
        kind: account.syncsSince ? 'to-reconnect' : 'to-connect',
        status: statusOf(account.cause, name),
      };
    default:
      return { kind: 'to-connect', status: 'Not connected.' };
  }
};

export const readingListViewsOf = (
  offered: readonly ReadingListRegistration[],
  { accounts, links, scans }: ReadingListsState,
  now: Date,
): ReadingListView[] =>
  offered.map(({ id, name }) => ({
    id,
    name,
    ...accountView(
      accounts.get(id),
      links.get(id) ?? new Map(),
      scans,
      name,
      now,
    ),
  }));
