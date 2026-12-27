import { ListAccount, ListSession } from '../domain/list-account';
import { SeriesCandidate } from '../domain/list-series';

const DAY_MS = 24 * 60 * 60 * 1000;

export const CONNECTED_AT = new Date('2026-12-20T10:00:00Z');

export const aSession = (session: Partial<ListSession> = {}): ListSession => ({
  accessToken: 'access',
  obtainedAt: CONNECTED_AT,
  expiresAt: new Date(CONNECTED_AT.getTime() + 365 * DAY_MS),
  ...session,
});

export const aConnectedAccount = (
  account: { session?: ListSession; syncsSince?: Date } = {},
): ListAccount => ({
  kind: 'connected',
  session: aSession(),
  syncsSince: CONNECTED_AT,
  ...account,
});

export const aCandidate = (
  title: string,
  candidate: Partial<SeriesCandidate> = {},
): SeriesCandidate => ({
  mediaId: 1,
  titles: [title],
  isNovel: false,
  ...candidate,
});
