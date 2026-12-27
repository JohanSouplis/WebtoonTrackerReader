import { ChapterWatch } from '../../new-chapters/domain/chapter-watch';
import { Cover } from '../../covers/domain/cover';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ChapterWatchRepository } from '../../new-chapters/ports/chapter-watch-repository.port';
import { CoverRepository } from '../../covers/ports/cover-repository.port';
import { ScanRepository } from '../../library/ports/scan-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export type RemovedScan = {
  readonly scan: ScanSnapshot;
  readonly cover?: Cover;
  readonly watch?: ChapterWatch;
};

export type ScanRemoval = {
  readonly library: ScanSnapshot[];
  readonly removed: RemovedScan;
};

export class DeleteScanUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly coverRepository: CoverRepository,
    private readonly watchRepository: ChapterWatchRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(title: ScanTitle): Promise<ScanRemoval> {
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      const scan = library.snapshotOf(title);
      library.remove(title);
      const cover = (await this.coverRepository.find([title])).get(title.value);
      const watch = (await this.watchRepository.find([title])).get(title.value);
      await this.coverRepository.remove(title);
      await this.watchRepository.remove(title);
      await this.scanRepository.save(library);
      return { library: library.snapshot(), removed: { scan, cover, watch } };
    });
  }
}
