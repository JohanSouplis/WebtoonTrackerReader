import { ChapterWatch, ChapterWatches } from '../domain/chapter-watch';
import { ScanTitle } from '../../shared-kernel/scan-title';

export interface ChapterWatchRepository {
  find(titles: readonly ScanTitle[]): Promise<ChapterWatches>;
  save(title: ScanTitle, watch: ChapterWatch): Promise<void>;
  move(from: ScanTitle, to: ScanTitle): Promise<void>;
  remove(title: ScanTitle): Promise<void>;
}
