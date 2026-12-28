import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { UnrecognizedSitesRepository } from '../ports/unrecognized-sites-repository.port';

export class DismissUnrecognizedSiteUseCase {
  constructor(
    private readonly unrecognizedSitesRepository: UnrecognizedSitesRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(host: string): Promise<void> {
    await this.transactions.perform(async () => {
      const sites = await this.unrecognizedSitesRepository.load();
      sites.answer(host);
      await this.unrecognizedSitesRepository.save(sites);
    });
  }
}
