import { ReadingList } from '../domain/reading-lists';
import { ListAccountRepository } from '../ports/list-account-repository.port';
import { SeriesLinkRepository } from '../ports/series-link-repository.port';

export class DisconnectReadingListUseCase {
  constructor(
    private readonly accountRepository: ListAccountRepository,
    private readonly linkRepository: SeriesLinkRepository,
  ) {}

  async execute(list: ReadingList): Promise<void> {
    await this.accountRepository.remove(list);
    await this.linkRepository.clear(list);
  }
}
