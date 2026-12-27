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
import { InMemoryWebPages } from '../../new-chapters/gateways/in-memory/in-memory-web-pages.gateway';
import { CheckNewChaptersUseCase } from '../../new-chapters/use-cases/check-new-chapters.use-case';
import { DeleteScanUseCase } from './delete-scan.use-case';
import { MergeScansUseCase } from './merge-scans.use-case';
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
});

const NOW = new Date('2026-12-24T09:00:00Z');
const NANO_MACHINE = ScanTitle.of('Nano Machine');
const SOLO_LEVELING = ScanTitle.of('Solo Leveling');
const NANO_URL = 'https://scans.org/series/nano-machine';
const SOLO_URL = 'https://scans.org/series/solo-leveling';

type ChangeDuringRead = {
  readonly deletes?: string;
  readonly renames?: string;
  readonly merges?: string;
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
  const alerts = new InMemoryNewChapterAlerts();
  const pages = new InMemoryWebPages({
    [NANO_URL]: seriesPage(NANO_URL, 191),
    [SOLO_URL]: seriesPage(SOLO_URL, 8),
  });
  const changeDuring = async (
    url: string,
    { deletes, renames, merges }: ChangeDuringRead,
  ): Promise<void> => {
    if (url === deletes) {
      await new DeleteScanUseCase(...upkeep).execute(NANO_MACHINE);
    }
    if (url === renames) {
      await new RenameScanUseCase(...upkeep).execute(
        NANO_MACHINE,
        ScanTitle.of('Nano'),
      );
    }
    if (url === merges) {
      await new MergeScansUseCase(...upkeep).execute(
        NANO_MACHINE,
        SOLO_LEVELING,
      );
    }
  };
  return {
    alerts,
    checkNewChapters: (change: ChangeDuringRead) =>
      new CheckNewChaptersUseCase(
        new InMemoryTrackingConsentRepository('granted'),
        scans,
        watches,
        new InMemoryHostProfileRepository(),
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
