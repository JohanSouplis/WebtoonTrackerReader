import { ChapterWatch, HostProfile } from '../domain/chapter-watch';
import { FetchedPage } from '../domain/fetched-page';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryChapterWatchRepository } from '../gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryHostProfileRepository } from '../gateways/in-memory/in-memory-host-profile-repository.gateway';
import { InMemoryNewChapterAlerts } from '../gateways/in-memory/in-memory-new-chapter-alerts.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryWatchSettingsRepository } from '../gateways/in-memory/in-memory-watch-settings-repository.gateway';
import { InMemoryWebPages } from '../gateways/in-memory/in-memory-web-pages.gateway';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { CheckNewChaptersUseCase } from './check-new-chapters.use-case';
import { aScan } from '../../library/use-cases/scans.fixture';

describe('reading a website to find new chapters', () => {
  it.each`
    situation                                                     | read                  | next             | nextPage
    ${'the address gains a digit'}                                | ${['/ch-99', 99]}     | ${'/ch-100'}     | ${'Chapter 100'}
    ${'the address pads its numbers with zeros'}                  | ${['/ch-009', 9]}     | ${'/ch-010'}     | ${'Chapter 10'}
    ${'the address writes two decimals'}                          | ${['/ch-12.00', 12]}  | ${'/ch-13.00'}   | ${'Chapter 13'}
    ${'a letter touches the number on one side'}                  | ${['/ch4', 4]}        | ${'/ch5'}        | ${'Chapter 5'}
    ${'a letter follows the number'}                              | ${['/4th', 4]}        | ${'/5th'}        | ${'Chapter 5'}
    ${'the series name holds the same number before the chapter'} | ${['/top-4/ch-4', 4]} | ${'/top-4/ch-5'} | ${'Chapter 5'}
    ${'the last chapter read is a decimal one'}                   | ${['/ch-4.5', 4.5]}   | ${'/ch-5'}       | ${'Chapter 5'}
  `(
    'should find the next chapter when $situation',
    async ({ read: [path, chapter], next, nextPage }) => {
      const { check, watch } = setUp({
        url: `${HOST}${path}`,
        chapter,
        pages: { [`${HOST}${next}`]: titled(nextPage) },
        lessons: { 'far-chapter': 'refused' },
      });

      await check();

      expect(await watch()).toMatchObject({ kind: 'new', url: HOST + next });
    },
  );

  it.each`
    situation                 | url
    ${'its host only'}        | ${'https://manga4.org/read/nano'}
    ${'the middle of a word'} | ${'https://scans.org/read/x4y'}
    ${'a longer number'}      | ${'https://scans.org/read/145'}
  `(
    'should ask for no page when the address holds the chapter number in $situation',
    async ({ url }) => {
      const { check, watch, web } = setUp({ url, chapter: 4 });

      await check();

      expect(web.fetchedUrls).toEqual([]);
      expect(await watch()).toMatchObject({
        kind: 'unsupported',
        reason: 'no-chapter-list',
      });
    },
  );

  it.each`
    situation                                    | nextPage
    ${'is missing'}                              | ${() => titled('Chapter 101', { status: 404 })}
    ${'says it was not found'}                   | ${() => titled('Chapter 101 not found')}
    ${'shows another chapter'}                   | ${() => titled('Chapter 100')}
    ${'leads to a page that is not the chapter'} | ${() => titled('101 best series', { url: 'https://scans.org/home' })}
  `(
    'should keep the series up to date when the next chapter $situation',
    async ({ nextPage }) => {
      const { check, watch, web, lessons } = setUp({
        pages: { [NEXT]: nextPage(), [READ]: titled('Chapter 100') },
      });

      await check();

      expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
      expect(web.fetchedUrls).toEqual([NEXT, READ]);
      expect(await lessons()).toMatchObject({
        'current-chapter': { value: 'shown', learnedAt: NOW },
      });
    },
  );

  it('should find the next chapter when its address leads to a longer one', async () => {
    const { check, watch } = setUp({
      pages: { [NEXT]: titled('Chapter 101', { url: `${NEXT}-the-end` }) },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
  });

  it('should believe a site that names the far chapter it does not have', async () => {
    const { check, watch } = setUp({
      pages: {
        [NEXT]: titled('Chapter 101'),
        [FAR]: titled('Chapter 4100', { status: 404 }),
      },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
  });

  it('should not conclude from a next chapter the server failed to send', async () => {
    const { check, watch, web } = setUp({
      pages: { [NEXT]: titled('Chapter 101', { status: 500 }) },
    });

    await check();

    expect(web.fetchedUrls).toEqual([NEXT]);
    expect(await watch()).toMatchObject({ kind: 'unsupported' });
  });

  it('should not read the last chapter again once the site has shown it', async () => {
    const { check, watch, web } = setUp({
      lessons: { 'current-chapter': 'shown' },
    });

    await check();

    expect(web.fetchedUrls).toEqual([NEXT]);
    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });

  it.each`
    lesson               | value       | reason
    ${'far-chapter'}     | ${'echoed'} | ${'echoes-any-chapter'}
    ${'current-chapter'} | ${'hidden'} | ${'script-only'}
  `(
    'should ask for no page once the $lesson of the site is known as $value',
    async ({ lesson, value, reason }) => {
      const { check, watch, web } = setUp({ lessons: { [lesson]: value } });

      await check();

      expect(web.fetchedUrls).toEqual([]);
      expect(await watch()).toMatchObject({ kind: 'unsupported', reason });
    },
  );

  it('should skip the series page of a site known to list no chapter there', async () => {
    const { check, web } = setUp({
      seriesUrl: SERIES,
      lessons: { 'series-page': 'no-chapter-list' },
    });

    await check();

    expect(web.fetchedUrls).toEqual([FEED, NEXT, READ]);
  });

  it.each`
    situation                                               | pages
    ${'its series page is missing'}                         | ${() => ({ [SERIES]: listing([99, 100, 101], { status: 404 }) })}
    ${'its series page lists two chapters'}                 | ${() => ({ [SERIES]: listing([100, 101]) })}
    ${'its series page stops before the last chapter read'} | ${() => ({ [SERIES]: listing([1, 2, 3]) })}
    ${'its feed fails'}                                     | ${() => ({ [FEED]: feed([101], { status: 500 }) })}
    ${'its feed address answers with a page'}               | ${() => ({ [FEED]: titled('<item><title>Chapter 101</title><link>/solo/ch-101</link></item>') })}
    ${'its last list page fails'}                           | ${() => ({ [SERIES]: listing([1, 2, 3], { more: '?page=5' }), [LAST_LIST_PAGE]: listing([99, 100, 101], { status: 500 }) })}
  `(
    'should announce nothing from a site when $situation',
    async ({ pages }) => {
      const { check, watch } = setUp({
        seriesUrl: SERIES,
        pages: pages(),
      });

      await check();

      expect(await watch()).toMatchObject({ kind: 'unsupported' });
    },
  );

  it('should not read the series page once the feed gives the last chapter read', async () => {
    const { check, watch, web } = setUp({
      seriesUrl: SERIES,
      pages: { [FEED]: feed([98, 99, 100]) },
    });

    await check();

    expect(web.fetchedUrls).toEqual([FEED]);
    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });

  it('should read the series page when the feed stops before the last chapter read', async () => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: { [FEED]: feed([98]), [SERIES]: listing([99, 100, 101]) },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
  });

  it('should not read a series page kept on another site', async () => {
    const elsewhere = 'https://elsewhere.org/series/solo';
    const { check, web } = setUp({ seriesUrl: elsewhere });

    await check();

    expect(web.fetchedUrls).not.toContain(elsewhere);
  });

  it.each([
    'https://www.webtoons.com/en/action/solo/ch-100',
    'https://www.webtoons.com/en/ch-100?title_no=7',
  ])('should ask for no WEBTOON feed from %s', async (url) => {
    const { check, web } = setUp({ url });

    await check();

    expect(web.fetchedUrls.filter((asked) => asked.includes('/rss'))).toEqual(
      [],
    );
    expect(web.fetchedUrls).not.toEqual([]);
  });

  it.each`
    learned        | after | value       | learnedAt
    ${'less than'} | ${-1} | ${'works'}  | ${'before'}
    ${'exactly'}   | ${0}  | ${'absent'} | ${'now'}
  `(
    'should believe the feed is $value when it is missing $learned 7 days after it worked',
    async ({ after, value, learnedAt }) => {
      const before = new Date(NOW.getTime() - 7 * DAY - after);
      const { check, lessons } = setUp({
        seriesUrl: SERIES,
        lessons: { feed: 'works' },
        learnedAt: before,
      });

      await check();

      expect((await lessons())?.feed).toEqual({
        value,
        learnedAt: learnedAt === 'now' ? NOW : before,
      });
    },
  );

  it('should look for the chapter after the latest one it knows', async () => {
    const { check, web } = setUp({
      known: aNewChapter(105),
      lessons: { 'current-chapter': 'shown' },
    });

    await check();

    expect(web.fetchedUrls).toEqual([`${HOST}/solo/ch-106`]);
  });

  it('should keep the address and the date of a new chapter it finds again', async () => {
    const known = aNewChapter(101);
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      known,
      pages: { [SERIES]: listing([99, 100, 101]) },
    });

    await check();

    expect(await watch()).toEqual({ ...known, checkedAt: NOW });
  });

  it.each`
    attempts | minutes
    ${1}     | ${30}
    ${2}     | ${60}
    ${9}     | ${360}
  `(
    'should wait $minutes minutes after $attempts failures and one more, counting from the first',
    async ({ attempts, minutes }) => {
      const since = new Date(NOW.getTime() - DAY);
      const { check, watch } = setUp({
        known: {
          kind: 'failing',
          site: 'scans.org',
          since,
          attempts,
          nextAttemptAt: NOW,
        },
        pages: { [NEXT]: { kind: 'unreachable' } },
      });

      await check();

      expect(await watch()).toMatchObject({
        kind: 'failing',
        since,
        attempts: attempts + 1,
        nextAttemptAt: new Date(NOW.getTime() + minutes * 60_000),
      });
    },
  );

  it('should leave alone for two hours a site that refuses a second time', async () => {
    const { check, host } = setUp({
      pages: { [NEXT]: titled('Just a moment...', { status: 403 }) },
      backoff: { strikes: 1, until: NOW },
    });

    await check();

    expect((await host())?.backoff).toEqual({
      strikes: 2,
      until: new Date(NOW.getTime() + DAY / 12),
    });
  });

  it('should forget the refusals of a site that answers', async () => {
    const { check, host } = setUp({ backoff: { strikes: 3, until: NOW } });

    await check();

    expect((await host())?.backoff).toBeUndefined();
  });
});

const NOW = new Date('2026-12-24T09:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const HOST = 'https://scans.org';
const SERIES = `${HOST}/solo`;
const FEED = `${HOST}/category/solo/feed/`;
const LAST_LIST_PAGE = `${SERIES}?page=5`;
const READ = `${SERIES}/ch-100`;
const NEXT = `${SERIES}/ch-101`;
const FAR = `${SERIES}/ch-4100`;

type Answer = { readonly status?: number; readonly url?: string };

const pageOf = (
  text: string,
  { status = 200, url = '' }: Answer,
): FetchedPage => ({ kind: 'page', status, url, text });

const titled = (title: string, answer: Answer = {}): FetchedPage =>
  pageOf(`<title>${title}</title>`, answer);

const listing = (
  chapters: readonly number[],
  { more, ...answer }: Answer & { readonly more?: string } = {},
): FetchedPage => {
  const links = chapters.map(
    (chapter) => `<a href="/solo/ch-${chapter}">Chapter ${chapter}</a>`,
  );
  return pageOf(
    links.join('') + (more ? `<a href="/solo${more}">Last</a>` : ''),
    answer,
  );
};

const feed = (
  chapters: readonly number[],
  answer: Answer = {},
): FetchedPage => {
  const items = chapters.map(
    (chapter) =>
      `<item><title>Chapter ${chapter}</title><link>https://scans.org/solo/ch-${chapter}</link></item>`,
  );
  return pageOf(`<rss>${items.join('')}</rss>`, answer);
};

const aNewChapter = (latest: number): ChapterWatch => ({
  kind: 'new',
  site: 'scans.org',
  latest,
  url: `${SERIES}/first-address-${latest}`,
  foundAt: new Date(NOW.getTime() - 2 * DAY),
  checkedAt: new Date(NOW.getTime() - DAY),
});

const setUp = ({
  url = READ,
  chapter = 100,
  seriesUrl,
  pages = {},
  known,
  lessons = {},
  learnedAt = NOW,
  backoff,
}: {
  url?: string;
  chapter?: number;
  seriesUrl?: string;
  pages?: Readonly<Record<string, FetchedPage>>;
  known?: ChapterWatch;
  lessons?: Readonly<Record<string, string>>;
  learnedAt?: Date;
  backoff?: HostProfile['backoff'];
}) => {
  const watches = new InMemoryChapterWatchRepository(
    known ? { Solo: known } : {},
  );
  const hosts = new InMemoryHostProfileRepository({
    'scans.org': {
      lessons: Object.fromEntries(
        Object.entries(lessons).map(([lesson, value]) => [
          lesson,
          { value, learnedAt },
        ]),
      ),
      backoff,
    },
  });
  const web = new InMemoryWebPages(pages);
  const host = async () => (await hosts.find(['scans.org'])).get('scans.org');
  return {
    web,
    host,
    lessons: async () => (await host())?.lessons,
    watch: async () => (await watches.find([ScanTitle.of('Solo')])).get('Solo'),
    check: () =>
      new CheckNewChaptersUseCase(
        new InMemoryTrackingConsentRepository('granted'),
        new InMemoryScanRepository([
          aScan({ title: 'Solo', chapter, url, seriesUrl, isFavorite: true }),
        ]),
        watches,
        hosts,
        new InMemoryWatchSettingsRepository({ checkEvery: '6h' }),
        web,
        web,
        new InMemoryNewChapterAlerts(),
        new FixedClock(NOW),
        new InMemoryTelemetryRecorder(),
        new InMemoryTransactionPerformer(),
      ).execute(),
  };
};
