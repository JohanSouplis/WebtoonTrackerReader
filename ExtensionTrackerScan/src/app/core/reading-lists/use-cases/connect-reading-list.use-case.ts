import { accountConnected, connectionMissed } from '../domain/list-account';
import { ReadingList } from '../domain/reading-lists';
import { ClockPort } from '../../platform/ports/clock.port';
import { ListAccountRepository } from '../ports/list-account-repository.port';
import { ListAuthorizationPort } from '../ports/list-authorization.port';
import { SeriesLinkRepository } from '../ports/series-link-repository.port';

export class ConnectReadingListUseCase {
  constructor(
    private readonly authorizations: ReadonlyMap<
      ReadingList,
      ListAuthorizationPort
    >,
    private readonly accountRepository: ListAccountRepository,
    private readonly linkRepository: SeriesLinkRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(list: ReadingList): Promise<void> {
    const answer = await this.authorizations.get(list)?.authorize();
    if (answer?.kind === 'granted') {
      await this.linkRepository.clear(list);
      await this.accountRepository.update(
        list,
        accountConnected(answer.grant, this.clock.now()),
      );
    } else if (answer) {
      await this.accountRepository.update(list, connectionMissed(answer.kind));
    }
  }
}
