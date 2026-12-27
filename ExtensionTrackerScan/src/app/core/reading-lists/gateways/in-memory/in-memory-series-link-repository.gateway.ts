import { SeriesLink, SeriesLinks } from '../../domain/list-sync';
import { ReadingList } from '../../domain/reading-lists';
import { ScanTitle } from '../../../shared-kernel/scan-title';
import { SeriesLinkRepository } from '../../ports/series-link-repository.port';

type LinksByTitle = Readonly<Record<string, SeriesLink>>;

export class InMemorySeriesLinkRepository implements SeriesLinkRepository {
  private readonly links = new Map<ReadingList, Map<string, SeriesLink>>();

  constructor(
    links: Partial<Readonly<Record<ReadingList, LinksByTitle>>> = {},
  ) {
    this.keep('anilist', links.anilist);
    this.keep('myanimelist', links.myanimelist);
  }

  async find(
    list: ReadingList,
    titles: readonly ScanTitle[],
  ): Promise<SeriesLinks> {
    return new Map(
      titles.flatMap((title) => {
        const link = this.links.get(list)?.get(title.seriesKey.value);
        return link ? [[title.value, link]] : [];
      }),
    );
  }

  async save(
    list: ReadingList,
    title: ScanTitle,
    link: SeriesLink,
  ): Promise<void> {
    this.links.get(list)?.set(title.seriesKey.value, link);
  }

  async clear(list: ReadingList): Promise<void> {
    this.links.get(list)?.clear();
  }

  private keep(list: ReadingList, links: LinksByTitle = {}): void {
    this.links.set(
      list,
      new Map(
        Object.entries(links).map(([title, link]) => [
          ScanTitle.of(title).seriesKey.value,
          link,
        ]),
      ),
    );
  }
}
