import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ChapterWatchRepository } from '../../new-chapters/ports/chapter-watch-repository.port';
import { CoverRepository } from '../../covers/ports/cover-repository.port';
import { ScanRepository } from '../../library/ports/scan-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class RenameScanUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly coverRepository: CoverRepository,
    private readonly watchRepository: ChapterWatchRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(
    title: ScanTitle,
    newTitle: ScanTitle,
  ): Promise<ScanSnapshot[]> {
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      library.rename(title, newTitle);
      await this.scanRepository.save(library);
      await this.coverRepository.move(title, newTitle);
      await this.watchRepository.move(title, newTitle);
      return library.snapshot();
    });
  }
}
