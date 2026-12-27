import { ListGrant } from '../../domain/list-account';
import {
  ListSeries,
  ProgressUpdate,
  SeriesCandidate,
} from '../../domain/list-series';
import { ListAnswer, ListFailure, SaveAnswer } from '../../domain/list-sync';
import { ReadingListPort } from '../../ports/reading-list.port';

export type ListRequest =
  | { readonly kind: 'renew'; readonly refreshToken: string }
  | { readonly kind: 'search'; readonly title: string }
  | { readonly kind: 'read'; readonly mediaId: number }
  | ({ readonly kind: 'save'; readonly mediaId: number } & ProgressUpdate);

type Answering = (
  request: ListRequest,
) => ListFailure | undefined | Promise<ListFailure | undefined>;

const wordsOf = (title: string): string[] => title.toLowerCase().split(/\W+/);

export class InMemoryReadingList implements ReadingListPort {
  readonly requests: ListRequest[] = [];
  readonly usedTokens: string[] = [];
  answering: Answering = () => undefined;
  private readonly series: Map<number, SeriesCandidate>;

  constructor(
    series: readonly SeriesCandidate[] = [],
    private readonly renewedGrant: ListGrant = {
      accessToken: 'renewed-access',
      refreshToken: 'renewed-refresh',
      lifetimeMs: 60 * 60 * 1000,
    },
  ) {
    this.series = new Map(series.map((one) => [one.mediaId, one]));
  }

  async renewSession(refreshToken: string): Promise<ListAnswer<ListGrant>> {
    return (
      (await this.failureOf({ kind: 'renew', refreshToken })) ?? {
        kind: 'answered',
        value: this.renewedGrant,
      }
    );
  }

  async search(
    title: string,
    accessToken: string,
  ): Promise<ListAnswer<readonly SeriesCandidate[]>> {
    this.usedTokens.push(accessToken);
    const words = wordsOf(title);
    return (
      (await this.failureOf({ kind: 'search', title })) ?? {
        kind: 'answered',
        value: [...this.series.values()].filter(({ titles }) =>
          titles.some((known) =>
            wordsOf(known).some((word) => words.includes(word)),
          ),
        ),
      }
    );
  }

  async findSeries(
    mediaId: number,
    accessToken: string,
  ): Promise<ListAnswer<ListSeries>> {
    this.usedTokens.push(accessToken);
    const failure = await this.failureOf({ kind: 'read', mediaId });
    const series = this.series.get(mediaId);
    return (
      failure ??
      (series ? { kind: 'answered', value: series } : { kind: 'rejected' })
    );
  }

  async saveProgress(
    mediaId: number,
    update: ProgressUpdate,
    accessToken: string,
  ): Promise<SaveAnswer> {
    this.usedTokens.push(accessToken);
    const failure = await this.failureOf({ kind: 'save', mediaId, ...update });
    const series = this.series.get(mediaId);
    if (failure || !series) {
      return failure ?? { kind: 'rejected' };
    }
    this.series.set(mediaId, { ...series, entry: update });
    return { kind: 'answered' };
  }

  private async failureOf(
    request: ListRequest,
  ): Promise<ListFailure | undefined> {
    this.requests.push(request);
    return this.answering(request);
  }
}
