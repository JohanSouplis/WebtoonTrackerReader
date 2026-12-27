import { Rating } from '../domain/rating';
import { ScanSnapshot } from '../domain/scan-library';
import { ScanTitle } from '../domain/scan-title';
import { ScanRepository } from '../ports/scan-repository.port';
import { TransactionPerformerPort } from '../ports/transaction-performer.port';

export class RateScanUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(title: ScanTitle, rating: Rating): Promise<ScanSnapshot[]> {
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      library.rate(title, rating);
      await this.scanRepository.save(library);
      return library.snapshot();
    });
  }
}
