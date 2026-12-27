import { ScanTitle } from '../../shared-kernel/scan-title';
import { SeriesKey } from '../../shared-kernel/series-key';

export type ListStatus =
  'reading' | 'completed' | 'planned' | 'paused' | 'dropped' | 'rereading';

export type ListEntry = {
  readonly progress: number;
  readonly status: ListStatus;
};

export type ProgressUpdate = {
  readonly progress: number;
  readonly status: Extract<ListStatus, 'reading' | 'completed'>;
};

export type ListSeries = {
  readonly mediaId: number;
  readonly totalChapters?: number;
  readonly entry?: ListEntry;
};

export type SeriesCandidate = ListSeries & {
  readonly titles: readonly string[];
  readonly isNovel: boolean;
};

export const candidateFor = (
  title: ScanTitle,
  chapter: number,
  candidates: readonly SeriesCandidate[],
): SeriesCandidate | undefined => {
  const sameSeries = candidates.filter(
    ({ titles, isNovel, totalChapters = Infinity }) =>
      !isNovel &&
      totalChapters >= chapter &&
      titles.some(
        (known) => SeriesKey.of(known).match(title.seriesKey) === 'same',
      ),
  );
  if (sameSeries.length === 1) {
    return sameSeries[0];
  }
  const exactSeries = sameSeries.filter(({ titles }) =>
    titles.some((known) => SeriesKey.of(known).equals(title.seriesKey)),
  );
  return exactSeries.length === 1 ? exactSeries[0] : undefined;
};

export const updateFor = (
  { entry, totalChapters = Infinity }: ListSeries,
  chapter: number,
): ProgressUpdate | undefined => {
  const isFinished =
    entry?.status === 'completed' || entry?.status === 'rereading';
  if (
    isFinished ||
    chapter <= (entry?.progress ?? 0) ||
    chapter > totalChapters
  ) {
    return undefined;
  }
  return {
    progress: chapter,
    status: chapter === totalChapters ? 'completed' : 'reading',
  };
};
