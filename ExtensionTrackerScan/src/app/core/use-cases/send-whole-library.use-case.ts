import { wholeLibraryWanted } from '../domain/list-account';
import { ReadingList } from '../domain/reading-lists';
import { ListAccountRepository } from '../ports/list-account-repository.port';

export class SendWholeLibraryUseCase {
  constructor(private readonly accountRepository: ListAccountRepository) {}

  async execute(list: ReadingList): Promise<void> {
    await this.accountRepository.update(list, wholeLibraryWanted);
  }
}
