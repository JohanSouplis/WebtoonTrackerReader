import { settleCover } from '../../covers/domain/cover';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { MergedScans } from '../domain/scan-merge';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ChapterWatchRepository } from '../../new-chapters/ports/chapter-watch-repository.port';
import { CoverRepository } from '../../covers/ports/cover-repository.port';
import { ScanRepository } from '../../library/ports/scan-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class UnmergeScansUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly coverRepository: CoverRepository,
    private readonly watchRepository: ChapterWatchRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute({ source, target }: MergedScans): Promise<ScanSnapshot[]> {
    const sourceTitle = ScanTitle.of(source.scan.title);
    const targetTitle = ScanTitle.of(target.scan.title);
    return this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      library.unmerge(target.scan, source.scan);
      const targetCover = target.cover;
      if (targetCover) {
        await this.coverRepository.update(targetTitle, () => targetCover);
      } else {
        await this.coverRepository.remove(targetTitle);
      }
      if (target.watch) {
        await this.watchRepository.save(targetTitle, target.watch);
      } else {
        await this.watchRepository.remove(targetTitle);
      }
      if (source.cover) {
        await this.coverRepository.update(
          sourceTitle,
          settleCover(source.cover),
        );
      }
      if (source.watch) {
        await this.watchRepository.save(sourceTitle, source.watch);
      }
      await this.scanRepository.save(library);
      return library.snapshot();
    });
  }
}
