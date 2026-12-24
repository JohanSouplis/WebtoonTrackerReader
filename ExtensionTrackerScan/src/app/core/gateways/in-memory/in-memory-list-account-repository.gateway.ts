import {
  AccountChange,
  ListAccount,
  ListAccounts,
} from '../../domain/list-account';
import { ReadingList } from '../../domain/reading-lists';
import { ListAccountRepository } from '../../ports/list-account-repository.port';

export class InMemoryListAccountRepository implements ListAccountRepository {
  private readonly accounts: Map<ReadingList, ListAccount>;

  constructor(accounts: ListAccounts = new Map()) {
    this.accounts = new Map(accounts);
  }

  async load(): Promise<ListAccounts> {
    return new Map(this.accounts);
  }

  async update(list: ReadingList, change: AccountChange): Promise<void> {
    const account = change(this.accounts.get(list));
    if (account) {
      this.accounts.set(list, account);
    }
  }

  async remove(list: ReadingList): Promise<void> {
    this.accounts.delete(list);
  }
}
