import { Rating } from '../../library/domain/rating';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryBrowserHistory } from '../../library/gateways/in-memory/in-memory-browser-history.gateway';
import { InMemoryChapterWatchRepository } from '../../new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryCrashReporter } from '../../page-recognition/gateways/in-memory/in-memory-crash-reporter.gateway';
import { InMemoryReportSettingsRepository } from '../../consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../../page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { DeleteScanUseCase } from './delete-scan.use-case';
import { ImportReadingHistoryUseCase } from '../../library/use-cases/import-reading-history.use-case';
import { RateScanUseCase } from '../../library/use-cases/rate-scan.use-case';
import { RecordVisitedPageUseCase } from '../../library/use-cases/record-visited-page.use-case';
import { RenameScanUseCase } from './rename-scan.use-case';
import { aScan } from '../../library/use-cases/scans.fixture';
import { ToggleFavoriteUseCase } from '../../library/use-cases/toggle-favorite.use-case';

describe('library writes made at the same time', () => {
  it('should keep both the new chapter and the favorite when the reader follows the series while its chapter is recorded', async () => {
    const { recordVisitedPage, toggleFavorite, scans } = setUp();

    await Promise.all([
      recordVisitedPage.execute(pageOf('Nano Machine', 191)),
      toggleFavorite.execute(NANO_MACHINE),
    ]);

    expect(await scans()).toEqual([
      expect.objectContaining({
        title: 'Nano Machine',
        chapter: 191,
        isFavorite: true,
      }),
      expect.objectContaining({ title: 'Solo Leveling' }),
    ]);
  });

  it('should keep every reading when several chapters open at once', async () => {
    const { recordVisitedPage, titles } = setUp();

    await Promise.all(
      ['Omniscient Reader', 'Tower of God', 'The Beginning After The End'].map(
        (title) => recordVisitedPage.execute(pageOf(title, 5)),
      ),
    );

    expect(await titles()).toEqual([
      'Nano Machine',
      'Solo Leveling',
      'Omniscient Reader',
      'Tower of God',
      'The Beginning After The End',
    ]);
  });

  it('should keep a chapter opened while the history is imported', async () => {
    const { recordVisitedPage, importReadingHistory, titles } = setUp();

    await Promise.all([
      importReadingHistory.execute(),
      recordVisitedPage.execute(pageOf('Omniscient Reader', 5)),
    ]);

    expect((await titles()).sort()).toEqual([
      'Nano Machine',
      'Omniscient Reader',
      'Solo Leveling',
      'Tower of God',
    ]);
  });

  it('should apply every change when the reader rates, renames and deletes at once', async () => {
    const { rateScan, renameScan, deleteScan, scans } = setUp();

    await Promise.all([
      rateScan.execute(NANO_MACHINE, Rating.of(9)),
      renameScan.execute(NANO_MACHINE, ScanTitle.of('Nano')),
      deleteScan.execute(ScanTitle.of('Solo Leveling')),
    ]);

    expect(await scans()).toEqual([
      expect.objectContaining({ title: 'Nano', rating: 9 }),
    ]);
  });

  it('should still record a chapter when the write before it fails', async () => {
    const { recordVisitedPage, toggleFavorite, titles } = setUp();

    const failed = toggleFavorite.execute(ScanTitle.of('Unknown'));
    const recorded = recordVisitedPage.execute(pageOf('Omniscient Reader', 5));

    await expect(failed).rejects.toThrow();
    await recorded;
    expect(await titles()).toContain('Omniscient Reader');
  });
});

const NOW = new Date('2026-12-24T09:00:00Z');
const NANO_MACHINE = ScanTitle.of('Nano Machine');

const pageOf = (title: string, chapter: number) => ({
  pageTitle: `${title} - Chapter ${chapter} - Flame Comics`,
  url: `https://flamecomics.xyz/${title.toLowerCase().replace(/ /g, '-')}-chapter-${chapter}/`,
});

const setUp = () => {
  const transactions = new InMemoryTransactionPerformer();
  const trackingConsent = new InMemoryTrackingConsentRepository('granted');
  const scanRepository = new InMemoryScanRepository([
    aScan({ title: 'Nano Machine', chapter: 190 }),
    aScan({ title: 'Solo Leveling', chapter: 8 }),
  ]);
  const suggestions = new InMemorySeriesSuggestionsRepository();
  const covers = new InMemoryCoverRepository();
  const watches = new InMemoryChapterWatchRepository();
  const crashReporter = new InMemoryCrashReporter();
  const reportSettings = new InMemoryReportSettingsRepository();
  const telemetry = new InMemoryTelemetryRecorder();
  const scans = async () => (await scanRepository.load()).snapshot();
  return {
    recordVisitedPage: new RecordVisitedPageUseCase(
      trackingConsent,
      scanRepository,
      suggestions,
      new InMemoryUnrecognizedSitesRepository(),
      crashReporter,
      reportSettings,
      new FixedClock(NOW),
      telemetry,
      transactions,
    ),
    importReadingHistory: new ImportReadingHistoryUseCase(
      trackingConsent,
      new InMemoryBrowserHistory([
        { page: pageOf('Tower of God', 3), readAt: NOW },
      ]),
      scanRepository,
      suggestions,
      crashReporter,
      reportSettings,
      telemetry,
      transactions,
    ),
    toggleFavorite: new ToggleFavoriteUseCase(scanRepository, transactions),
    rateScan: new RateScanUseCase(scanRepository, transactions),
    renameScan: new RenameScanUseCase(
      scanRepository,
      covers,
      watches,
      transactions,
    ),
    deleteScan: new DeleteScanUseCase(
      scanRepository,
      covers,
      watches,
      transactions,
    ),
    scans,
    titles: async () => (await scans()).map(({ title }) => title),
  };
};
