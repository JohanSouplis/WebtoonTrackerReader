import { ListGrant } from '../domain/list-account';
import {
  ListSeries,
  ProgressUpdate,
  SeriesCandidate,
} from '../domain/list-series';
import { ListAnswer, SaveAnswer } from '../domain/list-sync';

export interface ReadingListPort {
  renewSession(refreshToken: string): Promise<ListAnswer<ListGrant>>;
  search(
    title: string,
    accessToken: string,
  ): Promise<ListAnswer<readonly SeriesCandidate[]>>;
  findSeries(
    mediaId: number,
    accessToken: string,
  ): Promise<ListAnswer<ListSeries>>;
  saveProgress(
    mediaId: number,
    update: ProgressUpdate,
    accessToken: string,
  ): Promise<SaveAnswer>;
}
