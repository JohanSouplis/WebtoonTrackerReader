import { answerDisclosure } from './app/core/consent/domain/tracking-consent';
import { InMemoryBrowserHistory } from './app/core/library/gateways/in-memory/in-memory-browser-history.gateway';
import { InMemoryCrashReporter } from './app/core/page-recognition/gateways/in-memory/in-memory-crash-reporter.gateway';
import { InMemoryReportSettingsRepository } from './app/core/consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from './app/core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from './app/core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from './app/core/diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from './app/core/consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from './app/core/platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { HistoryVisit } from './app/core/library/ports/browser-history.port';
import { ImportReadingHistoryUseCase } from './app/core/library/use-cases/import-reading-history.use-case';
import { watchReadingHistory } from './reading-history-import';

describe('watchReadingHistory', () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => jest.useRealTimers());

  it('should import the history at once when the reader agrees', async () => {
    const { trackingConsent, titles } = await wakeServiceWorker('not-asked');
    expect(await titles()).toEqual([]);

    await trackingConsent.save(answerDisclosure('granted', READ_AT));
    await jest.advanceTimersByTimeAsync(0);

    expect(await titles()).toEqual(['Nano Machine']);
  });

  it('should import the history on every start and every hour when the tracking is granted', async () => {
    const { history } = await wakeServiceWorker('granted');
    expect(history.searches).toBe(1);

    await jest.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);

    expect(history.searches).toBe(3);
  });

  it('should wait for the import in progress when the answer of the reader wakes the service worker', async () => {
    const { trackingConsent, history } = await wakeServiceWorker('granted', {
      searchMs: 1000,
    });

    await trackingConsent.save(answerDisclosure('granted', READ_AT));
    await jest.advanceTimersByTimeAsync(5000);

    expect(history.searches).toBe(2);
    expect(history.mostSearchesAtOnce).toBe(1);
  });
});

const READ_AT = new Date('2026-12-24T09:00:00Z');

class SlowBrowserHistory extends InMemoryBrowserHistory {
  searches = 0;
  mostSearchesAtOnce = 0;
  private searching = 0;

  constructor(
    visits: readonly HistoryVisit[],
    private readonly searchMs: number,
  ) {
    super(visits);
  }

  override async findVisitsNotYetImported(): Promise<HistoryVisit[]> {
    this.searches += 1;
    this.searching += 1;
    this.mostSearchesAtOnce = Math.max(this.mostSearchesAtOnce, this.searching);
    await new Promise((resolve) => setTimeout(resolve, this.searchMs));
    this.searching -= 1;
    return super.findVisitsNotYetImported();
  }
}

const wakeServiceWorker = async (
  consent: 'not-asked' | 'granted',
  { searchMs = 0 }: { searchMs?: number } = {},
) => {
  const trackingConsent = new InMemoryTrackingConsentRepository(consent);
  const scanRepository = new InMemoryScanRepository([]);
  const history = new SlowBrowserHistory(
    [
      {
        page: {
          pageTitle: 'Nano Machine - Chapter 190 - Flame Comics',
          url: 'https://flamecomics.xyz/nano-machine-chapter-190/',
        },
        readAt: READ_AT,
      },
    ],
    searchMs,
  );
  watchReadingHistory(
    new ImportReadingHistoryUseCase(
      trackingConsent,
      history,
      scanRepository,
      new InMemorySeriesSuggestionsRepository(),
      new InMemoryCrashReporter(),
      new InMemoryReportSettingsRepository(),
      new InMemoryTelemetryRecorder(),
      new InMemoryTransactionPerformer(),
    ),
    trackingConsent,
  );
  await jest.advanceTimersByTimeAsync(0);
  return {
    trackingConsent,
    history,
    titles: async () =>
      (await scanRepository.load()).snapshot().map(({ title }) => title),
  };
};
