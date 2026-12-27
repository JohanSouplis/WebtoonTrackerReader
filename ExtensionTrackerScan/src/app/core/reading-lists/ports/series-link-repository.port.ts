import { SeriesLink, SeriesLinks } from '../domain/list-sync';
import { ReadingList } from '../domain/reading-lists';
import { ScanTitle } from '../../shared-kernel/scan-title';

export interface SeriesLinkRepository {
  find(list: ReadingList, titles: readonly ScanTitle[]): Promise<SeriesLinks>;
  save(list: ReadingList, title: ScanTitle, link: SeriesLink): Promise<void>;
  clear(list: ReadingList): Promise<void>;
}
