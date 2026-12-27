import { ListGrant } from '../domain/list-account';
import {
  ListEntry,
  ListSeries,
  ListStatus,
  ProgressUpdate,
  SeriesCandidate,
} from '../domain/list-series';
import { ListAnswer, SaveAnswer } from '../domain/list-sync';
import { ReadingListPort } from '../ports/reading-list.port';
import { requestList, textsOf, totalOf } from './list-request';
import { requestMyAnimeListSession } from './myanimelist-session';
import { isRecord } from '../../platform/gateways/untrusted-data';

const API_URL = 'https://api.myanimelist.net/v2/manga';

const LONGEST_SEARCH = 64;

const STATUSES: ReadonlyMap<unknown, ListStatus> = new Map([
  ['reading', 'reading'],
  ['completed', 'completed'],
  ['on_hold', 'paused'],
  ['dropped', 'dropped'],
  ['plan_to_read', 'planned'],
]);

const NOVELS: readonly unknown[] = ['novel', 'light_novel'];

const entryOf = (stored: unknown): ListEntry | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const status =
    stored['is_rereading'] === true
      ? 'rereading'
      : STATUSES.get(stored['status']);
  const progress = stored['num_chapters_read'];
  return status && typeof progress === 'number'
    ? { progress, status }
    : undefined;
};

const seriesOf = (manga: unknown): ListSeries | undefined => {
  if (!isRecord(manga) || typeof manga['id'] !== 'number') {
    return undefined;
  }
  const series: ListSeries = {
    mediaId: manga['id'],
    totalChapters: totalOf(manga['num_chapters']),
  };
  if (!manga['my_list_status']) {
    return series;
  }
  const entry = entryOf(manga['my_list_status']);
  return entry && { ...series, entry };
};

const candidateOf = (result: unknown): SeriesCandidate[] => {
  const manga = isRecord(result) ? result['node'] : undefined;
  const series = seriesOf(manga);
  if (!series || !isRecord(manga)) {
    return [];
  }
  const alternativeTitles = isRecord(manga['alternative_titles'])
    ? manga['alternative_titles']
    : {};
  return [
    {
      ...series,
      titles: textsOf(
        manga['title'],
        alternativeTitles['en'],
        alternativeTitles['ja'],
        alternativeTitles['synonyms'],
      ),
      isNovel: NOVELS.includes(manga['media_type']),
    },
  ];
};

const candidatesOf = (body: unknown): SeriesCandidate[] | undefined =>
  isRecord(body) && Array.isArray(body['data'])
    ? body['data'].flatMap(candidateOf)
    : undefined;

const authorizedBy = (accessToken: string): Record<string, string> => ({
  Authorization: `Bearer ${accessToken}`,
});

export class MyAnimeListReadingList implements ReadingListPort {
  constructor(private readonly clientId: string) {}

  renewSession(refreshToken: string): Promise<ListAnswer<ListGrant>> {
    return requestMyAnimeListSession({
      client_id: this.clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
  }

  search(
    title: string,
    accessToken: string,
  ): Promise<ListAnswer<readonly SeriesCandidate[]>> {
    const parameters = new URLSearchParams({
      q: [...title].slice(0, LONGEST_SEARCH).join(''),
      limit: '10',
      nsfw: 'true',
      fields: 'alternative_titles,num_chapters,media_type,my_list_status',
    });
    return requestList(
      `${API_URL}?${parameters}`,
      { headers: authorizedBy(accessToken) },
      candidatesOf,
    );
  }

  findSeries(
    mediaId: number,
    accessToken: string,
  ): Promise<ListAnswer<ListSeries>> {
    const parameters = new URLSearchParams({
      fields: 'num_chapters,my_list_status',
    });
    return requestList(
      `${API_URL}/${mediaId}?${parameters}`,
      { headers: authorizedBy(accessToken) },
      seriesOf,
    );
  }

  saveProgress(
    mediaId: number,
    { progress, status }: ProgressUpdate,
    accessToken: string,
  ): Promise<SaveAnswer> {
    return requestList(
      `${API_URL}/${mediaId}/my_list_status`,
      {
        method: 'PATCH',
        headers: authorizedBy(accessToken),
        body: new URLSearchParams({
          status,
          num_chapters_read: `${progress}`,
        }),
      },
      (body) => body,
    );
  }
}
