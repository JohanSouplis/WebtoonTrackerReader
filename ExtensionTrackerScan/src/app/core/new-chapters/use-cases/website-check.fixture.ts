import { ChapterWatch } from '../domain/chapter-watch';
import { HostProfile } from '../domain/host-profile';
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

export const NOW = new Date('2026-12-24T09:00:00Z');
export const DAY = 24 * 60 * 60 * 1000;
export const HOST = 'https://scans.org';
export const SERIES = `${HOST}/solo`;
export const FEED = `${HOST}/category/solo/feed/`;
export const LAST_LIST_PAGE = `${SERIES}?page=5`;
export const READ = `${SERIES}/ch-100`;
export const NEXT = `${SERIES}/ch-101`;
export const FAR = `${SERIES}/ch-4100`;

type Answer = { readonly status?: number; readonly url?: string };

export const pageOf = (
  text: string,
  { status = 200, url = '' }: Answer = {},
): FetchedPage => ({ kind: 'page', status, url, text });

export const titled = (title: string, answer: Answer = {}): FetchedPage =>
  pageOf(`<title>${title}</title>`, answer);

export const listing = (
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

export const feed = (
  chapters: readonly number[],
  answer: Answer = {},
): FetchedPage => {
  const items = chapters.map(
    (chapter) =>
      `<item><title>Chapter ${chapter}</title><link>https://scans.org/solo/ch-${chapter}</link></item>`,
  );
  return pageOf(`<rss>${items.join('')}</rss>`, answer);
};

export const aNewChapter = (latest: number): ChapterWatch => ({
  kind: 'new',
  site: 'scans.org',
  latest,
  url: `${SERIES}/first-address-${latest}`,
  foundAt: new Date(NOW.getTime() - 2 * DAY),
  checkedAt: new Date(NOW.getTime() - DAY),
});

export const setUp = ({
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
