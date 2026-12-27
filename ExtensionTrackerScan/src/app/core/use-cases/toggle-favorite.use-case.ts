import { ScanSnapshot } from '../domain/scan-library';
import { ScanTitle } from '../domain/scan-title';
import { ScanRepository } from '../ports/scan-repository.port';
import { TransactionPerformerPort } from '../ports/transaction-performer.port';

export class ToggleFavoriteUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(title: ScanTitle): Promise<ScanSnapshot[]> {
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      library.toggleFavorite(title);
      await this.scanRepository.save(library);
      return library.snapshot();
    });
  }
}
