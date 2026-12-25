import {
  AccountChange,
  INTERRUPTIONS,
  ListAccount,
  ListAccounts,
  ListSession,
} from '../domain/list-account';
import { READING_LISTS, ReadingList } from '../domain/reading-lists';
import { ListAccountRepository } from '../ports/list-account-repository.port';

export const LIST_ACCOUNT_KEY_PREFIX = 'list-account:';

const keyOf = (list: ReadingList): string =>
  `${LIST_ACCOUNT_KEY_PREFIX}${list}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const dateOf = (value: unknown): Date | undefined => {
  const date = new Date(typeof value === 'string' ? value : NaN);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const sessionOf = (stored: unknown): ListSession | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const { accessToken, refreshToken } = stored;
  const obtainedAt = dateOf(stored['obtainedAt']);
  const expiresAt = dateOf(stored['expiresAt']);
  if (typeof accessToken !== 'string' || !obtainedAt || !expiresAt) {
    return undefined;
  }
  return typeof refreshToken === 'string'
    ? { accessToken, refreshToken, obtainedAt, expiresAt }
    : { accessToken, obtainedAt, expiresAt };
};

const accountOf = (stored: unknown): ListAccount | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const syncsSince = dateOf(stored['syncsSince']);
  if (stored['kind'] === 'connected') {
    const session = sessionOf(stored['session']);
    return session && syncsSince
      ? { kind: 'connected', session, syncsSince }
      : undefined;
  }
  const cause = INTERRUPTIONS.find((known) => known === stored['cause']);
  if (stored['kind'] !== 'interrupted' || !cause) {
    return undefined;
  }
  return syncsSince
    ? { kind: 'interrupted', cause, syncsSince }
    : { kind: 'interrupted', cause };
};

export class ChromeStorageListAccountRepository implements ListAccountRepository {
  private static changes: Promise<unknown> = Promise.resolve();

  async load(): Promise<ListAccounts> {
    const stored = await chrome.storage.local.get(
      READING_LISTS.map(({ id }) => keyOf(id)),
    );
    return new Map(
      READING_LISTS.flatMap(({ id }) => {
        const account = accountOf(stored[keyOf(id)]);
        return account ? [[id, account]] : [];
      }),
    );
  }

  update(list: ReadingList, change: AccountChange): Promise<void> {
    return this.enqueue(async () => {
      const account = change((await this.load()).get(list));
      if (account) {
        await chrome.storage.local.set({
          [keyOf(list)]: JSON.parse(JSON.stringify(account)),
        });
      }
    });
  }

  remove(list: ReadingList): Promise<void> {
    return this.enqueue(() => chrome.storage.local.remove(keyOf(list)));
  }

  private enqueue(change: () => Promise<void>): Promise<void> {
    const changed = ChromeStorageListAccountRepository.changes.then(change);
    ChromeStorageListAccountRepository.changes = changed.catch(() => undefined);
    return changed;
  }
}
