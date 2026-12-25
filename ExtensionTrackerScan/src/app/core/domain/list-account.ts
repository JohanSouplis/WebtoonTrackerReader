import { ReadingList } from './reading-lists';

export type ListGrant = {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly lifetimeMs: number;
};

export type ListSession = {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly obtainedAt: Date;
  readonly expiresAt: Date;
};

export const INTERRUPTIONS = [
  'session-expired',
  'cancelled',
  'failed',
] as const;

export type Interruption = (typeof INTERRUPTIONS)[number];

export type ConnectionFailure = Exclude<Interruption, 'session-expired'>;

export type ConnectedAccount = {
  readonly kind: 'connected';
  readonly session: ListSession;
  readonly syncsSince: Date;
};

export type ListAccount =
  | ConnectedAccount
  | {
      readonly kind: 'interrupted';
      readonly cause: Interruption;
      readonly syncsSince?: Date;
    };

export type ListAccounts = ReadonlyMap<ReadingList, ListAccount>;

export type AccountChange = (
  stored: ListAccount | undefined,
) => ListAccount | undefined;

export const WHOLE_LIBRARY = new Date(0);

export const sessionOf = (grant: ListGrant, now: Date): ListSession => ({
  accessToken: grant.accessToken,
  refreshToken: grant.refreshToken,
  obtainedAt: now,
  expiresAt: new Date(now.getTime() + grant.lifetimeMs),
});

export const dueRefreshToken = (
  { refreshToken, obtainedAt, expiresAt }: ListSession,
  now: Date,
): string | undefined =>
  now.getTime() >= (obtainedAt.getTime() + expiresAt.getTime()) / 2
    ? refreshToken
    : undefined;

export const usesSession = (
  account: ListAccount | undefined,
  { accessToken }: ListSession,
): account is ConnectedAccount =>
  account?.kind === 'connected' && account.session.accessToken === accessToken;

export const sessionRenewed =
  (previous: ListSession, session: ListSession): AccountChange =>
  (stored) =>
    usesSession(stored, previous) ? { ...stored, session } : stored;

export const sessionEnded =
  (session: ListSession): AccountChange =>
  (stored) =>
    usesSession(stored, session)
      ? {
          kind: 'interrupted',
          cause: 'session-expired',
          syncsSince: stored.syncsSince,
        }
      : stored;

export const accountConnected =
  (grant: ListGrant, now: Date): AccountChange =>
  (stored) => ({
    kind: 'connected',
    session: sessionOf(grant, now),
    syncsSince: stored?.syncsSince ?? now,
  });

export const connectionMissed =
  (cause: ConnectionFailure): AccountChange =>
  (stored) =>
    stored?.kind === 'connected'
      ? stored
      : { kind: 'interrupted', cause, syncsSince: stored?.syncsSince };

export const wholeLibraryWanted: AccountChange = (stored) =>
  stored?.kind === 'connected'
    ? { ...stored, syncsSince: WHOLE_LIBRARY }
    : stored;
