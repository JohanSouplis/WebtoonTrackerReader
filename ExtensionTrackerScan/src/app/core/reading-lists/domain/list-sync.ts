import {
  candidateFor,
  ListSeries,
  ProgressUpdate,
  SeriesCandidate,
  updateFor,
} from './list-series';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';

export type SeriesLink =
  | {
      readonly kind: 'linked';
      readonly mediaId: number;
      readonly settledChapter: number;
    }
  | { readonly kind: 'not-found'; readonly triedAt: Date };

export type SeriesLinks = ReadonlyMap<string, SeriesLink>;

export type ListFailure = {
  readonly kind: 'session-expired' | 'unavailable' | 'rejected';
};

export type ListAnswer<T> =
  { readonly kind: 'answered'; readonly value: T } | ListFailure;

export type SaveAnswer = { readonly kind: 'answered' } | ListFailure;

export type SyncStep =
  | { readonly kind: 'search'; readonly title: string }
  | { readonly kind: 'read'; readonly mediaId: number }
  | {
      readonly kind: 'save';
      readonly mediaId: number;
      readonly update: ProgressUpdate;
    }
  | { readonly kind: 'settled'; readonly link: SeriesLink }
  | {
      readonly kind: 'interrupted';
      readonly by: 'session-expired' | 'unavailable';
    };

export type SeriesToSync = {
  readonly title: ScanTitle;
  readonly chapter: number;
  readonly readAt: Date;
  readonly link?: SeriesLink;
};

export const LIST_REQUEST_SPACING = { atLeastMs: 2200, jitterMs: 300 };

const SERIES_PER_PASS = 40;

const NOT_FOUND_RETRY_MS = 30 * 24 * 60 * 60 * 1000;

const isDue = (
  link: SeriesLink | undefined,
  chapter: number,
  now: Date,
): boolean => {
  switch (link?.kind) {
    case 'linked':
      return chapter > link.settledChapter;
    case 'not-found':
      return now.getTime() - link.triedAt.getTime() >= NOT_FOUND_RETRY_MS;
    default:
      return true;
  }
};

export const seriesDue = (
  scans: readonly ScanSnapshot[],
  links: SeriesLinks,
  syncsSince: Date,
  now: Date,
): SeriesToSync[] =>
  scans
    .map(({ title, chapter, readAt }) => ({
      title: ScanTitle.of(title),
      chapter: Math.floor(chapter),
      readAt,
      link: links.get(title),
    }))
    .filter(
      ({ chapter, readAt, link }) =>
        chapter >= 1 && readAt >= syncsSince && isDue(link, chapter, now),
    );

export const seriesOfOnePass = (due: readonly SeriesToSync[]): SeriesToSync[] =>
  [...due]
    .sort((a, b) => b.readAt.getTime() - a.readAt.getTime())
    .slice(0, SERIES_PER_PASS);

const settledAt = (mediaId: number, settledChapter: number): SyncStep => ({
  kind: 'settled',
  link: { kind: 'linked', mediaId, settledChapter },
});

const notFound = (triedAt: Date): SyncStep => ({
  kind: 'settled',
  link: { kind: 'not-found', triedAt },
});

const afterFailure = ({ kind }: ListFailure, now: Date): SyncStep =>
  kind === 'rejected' ? notFound(now) : { kind: 'interrupted', by: kind };

const stepTowards = (series: ListSeries, chapter: number): SyncStep => {
  const { mediaId } = series;
  const update = updateFor(series, chapter);
  return update
    ? { kind: 'save', mediaId, update }
    : settledAt(mediaId, chapter);
};

export const firstStep = ({ title, link }: SeriesToSync): SyncStep =>
  link?.kind === 'linked'
    ? { kind: 'read', mediaId: link.mediaId }
    : { kind: 'search', title: title.value };

export const afterSearch = (
  { title, chapter }: SeriesToSync,
  answer: ListAnswer<readonly SeriesCandidate[]>,
  now: Date,
): SyncStep => {
  if (answer.kind !== 'answered') {
    return afterFailure(answer, now);
  }
  const series = candidateFor(title, chapter, answer.value);
  return series ? stepTowards(series, chapter) : notFound(now);
};

export const afterRead = (
  { chapter }: SeriesToSync,
  answer: ListAnswer<ListSeries>,
  now: Date,
): SyncStep =>
  answer.kind === 'answered'
    ? stepTowards(answer.value, chapter)
    : afterFailure(answer, now);

export const afterSave = (
  { chapter }: SeriesToSync,
  mediaId: number,
  answer: SaveAnswer,
  now: Date,
): SyncStep =>
  answer.kind === 'answered'
    ? settledAt(mediaId, chapter)
    : afterFailure(answer, now);
