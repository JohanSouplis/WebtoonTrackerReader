import { FixedClock } from './app/core/gateways/in-memory/fixed-clock.gateway';
import { InMemoryBrowserHistory } from './app/core/gateways/in-memory/in-memory-browser-history.gateway';
import { InMemoryCrashReporter } from './app/core/gateways/in-memory/in-memory-crash-reporter.gateway';
import { InMemoryReportSettingsRepository } from './app/core/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from './app/core/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from './app/core/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from './app/core/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from './app/core/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { ImportReadingHistoryUseCase } from './app/core/use-cases/import-reading-history.use-case';
import { RecordVisitedPageUseCase } from './app/core/use-cases/record-visited-page.use-case';
import { LibraryWriteQueue } from './library-write-queue';

describe('LibraryWriteQueue', () => {
  it('should keep every reading when several chapters open at once', async () => {
    const { queue, recordVisitedPage, titles } = setUp();

    await Promise.all(
      [NANO_MACHINE, SOLO_LEVELING, OMNISCIENT_READER].map((page) =>
        queue.add(() => recordVisitedPage.execute(page)),
      ),
    );

    expect(await titles()).toEqual([
      'Nano Machine',
      'Solo Leveling',
      'Omniscient Reader',
    ]);
  });

  it('should keep a chapter opened while the history is imported', async () => {
    const { queue, recordVisitedPage, importReadingHistory, titles } = setUp();

    await Promise.all([
      queue.add(() => importReadingHistory.execute()),
      queue.add(() => recordVisitedPage.execute(SOLO_LEVELING)),
    ]);

    expect(await titles()).toEqual(['Nano Machine', 'Solo Leveling']);
  });

  it('should run the next write and reject the failed one when a write fails', async () => {
    const { queue, recordVisitedPage, titles } = setUp();

    const failed = queue.add(() => Promise.reject(new Error('disk full')));
    const next = queue.add(() => recordVisitedPage.execute(NANO_MACHINE));

    await expect(failed).rejects.toThrow('disk full');
    await next;
    expect(await titles()).toEqual(['Nano Machine']);
  });
});

const pageOf = (title: string, slug: string) => ({
  pageTitle: `${title} - Chapter 190 - Flame Comics`,
  url: `https://flamecomics.xyz/${slug}-chapter-190/`,
});

const NANO_MACHINE = pageOf('Nano Machine', 'nano-machine');
const SOLO_LEVELING = pageOf('Solo Leveling', 'solo-leveling');
const OMNISCIENT_READER = pageOf('Omniscient Reader', 'omniscient-reader');

const setUp = () => {
  const now = new Date('2026-12-24T09:00:00Z');
  const trackingConsent = new InMemoryTrackingConsentRepository('granted');
  const scanRepository = new InMemoryScanRepository([]);
  const suggestions = new InMemorySeriesSuggestionsRepository();
  const crashReporter = new InMemoryCrashReporter();
  const reportSettings = new InMemoryReportSettingsRepository();
  const telemetry = new InMemoryTelemetryRecorder();
  return {
    queue: new LibraryWriteQueue(),
    recordVisitedPage: new RecordVisitedPageUseCase(
      trackingConsent,
      scanRepository,
      suggestions,
      crashReporter,
      reportSettings,
      new FixedClock(now),
      telemetry,
    ),
    importReadingHistory: new ImportReadingHistoryUseCase(
      trackingConsent,
      new InMemoryBrowserHistory([{ page: NANO_MACHINE, readAt: now }]),
      scanRepository,
      suggestions,
      crashReporter,
      reportSettings,
      telemetry,
    ),
    titles: async () =>
      (await scanRepository.load()).snapshot().map(({ title }) => title),
  };
};
