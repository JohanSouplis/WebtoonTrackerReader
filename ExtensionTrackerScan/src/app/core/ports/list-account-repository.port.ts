import { AccountChange, ListAccounts } from '../domain/list-account';
import { ReadingList } from '../domain/reading-lists';

export interface ListAccountRepository {
  load(): Promise<ListAccounts>;
  update(list: ReadingList, change: AccountChange): Promise<void>;
  remove(list: ReadingList): Promise<void>;
}
