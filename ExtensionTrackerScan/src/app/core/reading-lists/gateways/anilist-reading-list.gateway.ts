import { ListGrant } from '../domain/list-account';
import {
  ListEntry,
  ListSeries,
  ListStatus,
  ProgressUpdate,
  SeriesCandidate,
} from '../domain/list-series';
import { ListAnswer, ListFailure, SaveAnswer } from '../domain/list-sync';
import { ReadingListPort } from '../ports/reading-list.port';
import { refusalOf, requestList, textsOf, totalOf } from './list-request';
import { isRecord } from '../../platform/gateways/untrusted-data';

const API_URL = 'https://graphql.anilist.co/';

const ENTRY = 'mediaListEntry { progress status }';

const SEARCH = `query ($title: String) {
  Page(perPage: 10) {
    media(search: $title, type: MANGA) {
      id chapters format title { romaji english native } synonyms ${ENTRY}
    }
  }
}`;

const READ = `query ($mediaId: Int) {
  Media(id: $mediaId) { id chapters ${ENTRY} }
}`;

const SAVE = `mutation ($mediaId: Int, $progress: Int, $status: MediaListStatus) {
  SaveMediaListEntry(mediaId: $mediaId, progress: $progress, status: $status) { id }
}`;

const STATUSES: ReadonlyMap<unknown, ListStatus> = new Map([
  ['CURRENT', 'reading'],
  ['COMPLETED', 'completed'],
  ['PLANNING', 'planned'],
  ['DROPPED', 'dropped'],
  ['PAUSED', 'paused'],
  ['REPEATING', 'rereading'],
]);

const SAVED_STATUSES: Readonly<Record<ProgressUpdate['status'], string>> = {
  reading: 'CURRENT',
  completed: 'COMPLETED',
};

const entryOf = (stored: unknown): ListEntry | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const status = STATUSES.get(stored['status']);
  const progress = stored['progress'] === null ? 0 : stored['progress'];
  return status && typeof progress === 'number'
    ? { progress, status }
    : undefined;
};

const seriesOf = (media: unknown): ListSeries | undefined => {
  if (!isRecord(media) || typeof media['id'] !== 'number') {
    return undefined;
  }
  const series: ListSeries = {
    mediaId: media['id'],
    totalChapters: totalOf(media['chapters']),
  };
  if (!media['mediaListEntry']) {
    return series;
  }
  const entry = entryOf(media['mediaListEntry']);
  return entry && { ...series, entry };
};

const candidateOf = (media: unknown): SeriesCandidate[] => {
  const series = seriesOf(media);
  if (!series || !isRecord(media)) {
    return [];
  }
  const title = isRecord(media['title']) ? media['title'] : {};
  return [
    {
      ...series,
      titles: textsOf(
        title['romaji'],
        title['english'],
        title['native'],
        media['synonyms'],
      ),
      isNovel: media['format'] === 'NOVEL',
    },
  ];
};

const candidatesOf = (
  data: Record<string, unknown>,
): SeriesCandidate[] | undefined =>
  isRecord(data['Page']) && Array.isArray(data['Page']['media'])
    ? data['Page']['media'].flatMap(candidateOf)
    : undefined;

const errorsOf = (body: unknown): unknown[] =>
  isRecord(body) && Array.isArray(body['errors']) ? body['errors'] : [];

const failureOf = (status: number, body: unknown): ListFailure | undefined => {
  const errors = errorsOf(body);
  if (
    errors.some(
      (error) => isRecord(error) && error['message'] === 'Invalid token',
    )
  ) {
    return { kind: 'session-expired' };
  }
  return (
    refusalOf(status) ?? (errors.length > 0 ? { kind: 'rejected' } : undefined)
  );
};

const ask = <T>(
  query: string,
  variables: Readonly<Record<string, string | number>>,
  accessToken: string,
  valueOf: (data: Record<string, unknown>) => T | undefined,
): Promise<ListAnswer<T>> =>
  requestList(
    API_URL,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    },
    (body) =>
      isRecord(body) && isRecord(body['data'])
        ? valueOf(body['data'])
        : undefined,
    failureOf,
  );

export class AniListReadingList implements ReadingListPort {
  async renewSession(): Promise<ListAnswer<ListGrant>> {
    return { kind: 'session-expired' };
  }

  search(
    title: string,
    accessToken: string,
  ): Promise<ListAnswer<readonly SeriesCandidate[]>> {
    return ask(SEARCH, { title }, accessToken, candidatesOf);
  }

  findSeries(
    mediaId: number,
    accessToken: string,
  ): Promise<ListAnswer<ListSeries>> {
    return ask(READ, { mediaId }, accessToken, ({ Media }) => seriesOf(Media));
  }

  saveProgress(
    mediaId: number,
    { progress, status }: ProgressUpdate,
    accessToken: string,
  ): Promise<SaveAnswer> {
    return ask(
      SAVE,
      { mediaId, progress, status: SAVED_STATUSES[status] },
      accessToken,
      (data) => data,
    );
  }
}
