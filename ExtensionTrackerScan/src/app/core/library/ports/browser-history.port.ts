import { VisitedPage } from '../../page-recognition/domain/parsed-page';
import { ReadingOrigin } from '../../page-recognition/domain/reading';

export type HistoryVisit = {
  readonly page: VisitedPage;
  readonly readAt: Date;
};

export interface BrowserHistoryPort {
  findVisitsNotYetImported(): Promise<HistoryVisit[]>;
  originOf(visit: HistoryVisit): Promise<ReadingOrigin>;
}
