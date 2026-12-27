import { settleCover } from '../../covers/domain/cover';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ChapterWatchRepository } from '../../new-chapters/ports/chapter-watch-repository.port';
import { CoverRepository } from '../../covers/ports/cover-repository.port';
import { ScanRepository } from '../../library/ports/scan-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { RemovedScan } from './delete-scan.use-case';

export class RestoreScanUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly coverRepository: CoverRepository,
    private readonly watchRepository: ChapterWatchRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute({ scan, cover, watch }: RemovedScan): Promise<ScanSnapshot[]> {
    const title = ScanTitle.of(scan.title);
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      for (const twin of library.titlesOfSeries(scan)) {
        await this.coverRepository.move(twin, title);
        await this.watchRepository.move(twin, title);
      }
      library.undoRemoval(scan);
      if (cover) {
        await this.coverRepository.update(title, settleCover(cover));
      }
      if (watch) {
        await this.watchRepository.save(title, watch);
      }
      await this.scanRepository.save(library);
      return library.snapshot();
    });
  }
}
