import { FetchedPage } from '../../new-chapters/domain/fetched-page';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryChapterWatchRepository } from '../../new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryHostProfileRepository } from '../../new-chapters/gateways/in-memory/in-memory-host-profile-repository.gateway';
import { InMemoryNewChapterAlerts } from '../../new-chapters/gateways/in-memory/in-memory-new-chapter-alerts.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryWatchSettingsRepository } from '../../new-chapters/gateways/in-memory/in-memory-watch-settings-repository.gateway';
import { InMemoryWeb } from '../../covers/gateways/in-memory/in-memory-web.gateway';
import { InMemoryWebPages } from '../../new-chapters/gateways/in-memory/in-memory-web-pages.gateway';
import { BackfillCoversUseCase } from '../../covers/use-cases/backfill-covers.use-case';
import { CheckNewChaptersUseCase } from '../../new-chapters/use-cases/check-new-chapters.use-case';
import { ToggleFavoriteUseCase } from '../../library/use-cases/toggle-favorite.use-case';
import { Chapter } from '../../shared-kernel/chapter';
import { answerDisclosure } from '../../consent/domain/tracking-consent';
import { DeleteScanUseCase } from './delete-scan.use-case';
import { MergeScansUseCase } from './merge-scans.use-case';
import { RecordCoverUseCase } from '../../covers/use-cases/record-cover.use-case';
import { RenameScanUseCase } from './rename-scan.use-case';
import { aScan } from '../../library/use-cases/scans.fixture';

describe('changes the reader makes while websites answer', () => {
  it.each(['deletes', 'renames', 'merges'] as const)(
    'should neither watch, announce nor count the series the reader %s while its chapters are read',
    async (change) => {
      const { checkNewChapters, watchOf, alerts } = setUp();

      await checkNewChapters({ [change]: NANO_URL });

      expect(await watchOf('Nano Machine')).toBeUndefined();
      expect(alerts.announcements).toEqual([]);
      expect(alerts.counts).toEqual([0]);
    },
  );

  it.each(['stops following', 'reads'] as const)(
    'should neither announce nor count the new chapter of a series the reader %s while its chapters are read',
    async (change) => {
      const { checkNewChapters, alerts } = setUp();

      await checkNewChapters({ [change]: NANO_URL });

      expect(alerts.announcements).toEqual([]);
      expect(alerts.counts).toEqual([0]);
    },
  );

  it('should announce under its new name a series renamed while the next series is read', async () => {
    const { checkNewChapters, alerts } = setUp();

    await checkNewChapters({ renames: SOLO_URL });

    expect(alerts.announcements).toEqual([
      [{ title: 'Nano', chapter: 191, url: `${NANO_URL}/chapter-191` }],
    ]);
  });

  it('should ask for no other page and keep nothing once the reader stops the tracking', async () => {
    const { checkNewChapters, watchOf, hostOf, fetchedUrls, alerts } = setUp();

    await checkNewChapters({ 'stops the tracking': NANO_FEED_URL });

    expect(fetchedUrls()).toEqual([NANO_FEED_URL]);
    expect(await watchOf('Nano Machine')).toBeUndefined();
    expect(await hostOf('scans.org')).toBeUndefined();
    expect(alerts.announcements).toEqual([]);
    expect(alerts.counts).toEqual([]);
  });

  it('should keep nothing of the last page read when the reader stops the tracking meanwhile', async () => {
    const { checkNewChapters, watchOf, alerts } = setUp();

    await checkNewChapters({ 'stops the tracking': NANO_URL });

    expect(await watchOf('Nano Machine')).toBeUndefined();
    expect(alerts.announcements).toEqual([]);
    expect(alerts.counts).toEqual([]);
  });

  it('should announce nothing found before the reader stops the tracking', async () => {
    const { checkNewChapters, alerts } = setUp();

    await checkNewChapters({ 'stops the tracking': SOLO_URL });

    expect(alerts.announcements).toEqual([]);
    expect(alerts.counts).toEqual([]);
  });

  it('should announce and count the new chapter of a series the reader leaves alone', async () => {
    const { checkNewChapters, alerts } = setUp();

    await checkNewChapters({});

    expect(alerts.announcements).toEqual([
      [{ title: 'Nano Machine', chapter: 191, url: `${NANO_URL}/chapter-191` }],
    ]);
    expect(alerts.counts).toEqual([1]);
  });

  it('should neither announce nor count a new chapter of a series deleted while the next series is read', async () => {
    const { checkNewChapters, alerts } = setUp();

    await checkNewChapters({ deletes: SOLO_URL });

    expect(alerts.announcements).toEqual([]);
    expect(alerts.counts).toEqual([0]);
  });

  it.each(['deletes', 'renames', 'merges'] as const)(
    'should store no cover for the series the reader %s while its page is searched',
    async (change) => {
      const { recordCover, coverOf } = setUp();

      await recordCover({ [change]: COVER_URL });

      expect(await coverOf('Nano Machine')).toBeUndefined();
    },
  );

  it.each(['deletes', 'renames', 'merges'] as const)(
    'should store no cover for the series the reader %s while its cover is backfilled',
    async (change) => {
      const { backfillCovers, coverOf } = setUp();

      await backfillCovers({ [change]: COVER_URL });

      expect(await coverOf('Nano Machine')).toBeUndefined();
    },
  );

  it('should store the cover of a series the reader leaves alone', async () => {
    const { recordCover, coverOf } = setUp();

    await recordCover({});

    expect(await coverOf('Nano Machine')).toMatchObject({ kind: 'found' });
  });
});

const NOW = new Date('2026-12-24T09:00:00Z');
const NANO_MACHINE = ScanTitle.of('Nano Machine');
const SOLO_LEVELING = ScanTitle.of('Solo Leveling');
const NANO_URL = 'https://scans.org/series/nano-machine';
const NANO_FEED_URL = 'https://scans.org/category/nano-machine/feed/';
const SOLO_URL = 'https://scans.org/series/solo-leveling';
const COVER_URL = 'https://scans.org/covers/nano-machine.webp';
const NANO_PAGE = {
  pageTitle: 'Nano Machine Chapter 190',
  url: `${NANO_URL}/chapter-190`,
  metaImages: [COVER_URL],
};

type ChangeDuringRead = {
  readonly deletes?: string;
  readonly renames?: string;
  readonly merges?: string;
  readonly 'stops following'?: string;
  readonly reads?: string;
  readonly 'stops the tracking'?: string;
};

const seriesPage = (seriesUrl: string, latest: number): FetchedPage => ({
  kind: 'page',
  status: 200,
  url: seriesUrl,
  text: [latest - 2, latest - 1, latest]
    .map(
      (chapter) =>
        `<a href="${seriesUrl}/chapter-${chapter}">Chapter ${chapter}</a>`,
    )
    .join(''),
});

const setUp = () => {
  const transactions = new InMemoryTransactionPerformer();
  const scans = new InMemoryScanRepository([
    aScan({
      title: 'Nano Machine',
      chapter: 190,
      url: `${NANO_URL}/chapter-190`,
      seriesUrl: NANO_URL,
      isFavorite: true,
    }),
    aScan({
      title: 'Solo Leveling',
      chapter: 8,
      url: `${SOLO_URL}/chapter-8`,
      seriesUrl: SOLO_URL,
      isFavorite: true,
    }),
  ]);
  const covers = new InMemoryCoverRepository();
  const watches = new InMemoryChapterWatchRepository();
  const upkeep = [scans, covers, watches, transactions] as const;
  const hosts = new InMemoryHostProfileRepository();
  const consent = new InMemoryTrackingConsentRepository('granted');
  const alerts = new InMemoryNewChapterAlerts();
  const pages = new InMemoryWebPages({
    [NANO_URL]: seriesPage(NANO_URL, 191),
    [SOLO_URL]: seriesPage(SOLO_URL, 8),
  });
  const changeDuring = async (
    url: string,
    change: ChangeDuringRead,
  ): Promise<void> => {
    if (url === change.deletes) {
      await new DeleteScanUseCase(...upkeep).execute(NANO_MACHINE);
    }
    if (url === change.renames) {
      await new RenameScanUseCase(...upkeep).execute(
        NANO_MACHINE,
        ScanTitle.of('Nano'),
      );
    }
    if (url === change.merges) {
      await new MergeScansUseCase(...upkeep).execute(
        NANO_MACHINE,
        SOLO_LEVELING,
      );
    }
    if (url === change['stops following']) {
      await new ToggleFavoriteUseCase(scans, transactions).execute(
        NANO_MACHINE,
      );
    }
    if (url === change.reads) {
      const library = await scans.load();
      library.recordReading({
        title: NANO_MACHINE,
        chapter: Chapter.of(191),
        url: `${NANO_URL}/chapter-191`,
        readAt: NOW,
        origin: 'this-device',
      });
      await scans.save(library);
    }
    if (url === change['stops the tracking']) {
      await consent.save(answerDisclosure('declined', NOW));
    }
  };
  const coverSearch = (
    change: ChangeDuringRead,
  ): ConstructorParameters<typeof RecordCoverUseCase> => {
    const web = new InMemoryWeb(
      { [NANO_URL]: NANO_PAGE },
      { [COVER_URL]: { width: 720, height: 1030 } },
    );
    return [
      new InMemoryTrackingConsentRepository('granted'),
      scans,
      covers,
      web,
      {
        download: async (candidate) => {
          await changeDuring(candidate.imageUrl, change);
          return web.download(candidate);
        },
      },
      new FixedClock(NOW),
      new InMemoryTelemetryRecorder(),
      transactions,
    ];
  };
  return {
    alerts,
    fetchedUrls: () => pages.fetchedUrls,
    hostOf: async (site: string) => (await hosts.find([site])).get(site),
    recordCover: (change: ChangeDuringRead) =>
      new RecordCoverUseCase(...coverSearch(change)).execute(NANO_PAGE),
    backfillCovers: (change: ChangeDuringRead) =>
      new BackfillCoversUseCase(...coverSearch(change)).execute([NANO_MACHINE]),
    coverOf: async (title: string) =>
      (await covers.find([ScanTitle.of(title)])).get(title),
    checkNewChapters: (change: ChangeDuringRead) =>
      new CheckNewChaptersUseCase(
        consent,
        scans,
        watches,
        hosts,
        new InMemoryWatchSettingsRepository({ checkEvery: '6h' }),
        {
          fetchPage: async (url) => {
            await changeDuring(url, change);
            return pages.fetchPage(url);
          },
        },
        pages,
        alerts,
        new FixedClock(NOW),
        new InMemoryTelemetryRecorder(),
        transactions,
      ).execute(),
    watchOf: async (title: string) =>
      (await watches.find([ScanTitle.of(title)])).get(title),
  };
};
