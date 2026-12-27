import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class StopIgnoringSiteUseCase {
  constructor(
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(host: string): Promise<string[]> {
    return this.transactions.perform(async () => {
      const suggestions = await this.suggestionsRepository.load();
      suggestions.stopIgnoring(host);
      await this.suggestionsRepository.save(suggestions);
      return suggestions.ignoredHosts();
    });
  }
}
