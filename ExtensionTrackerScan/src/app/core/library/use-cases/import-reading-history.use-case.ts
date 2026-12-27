import { parsePage } from '../../page-recognition/domain/page-title-parser';
import { Reading } from '../../page-recognition/domain/reading';
import { readingTrustOf } from '../domain/reading-trust';
import { parseMissEvent } from '../../page-recognition/domain/parse-miss-event';
import { BrowserHistoryPort } from '../ports/browser-history.port';
import { CrashReporterPort } from '../../page-recognition/ports/crash-reporter.port';
import { ReportSettingsRepository } from '../../consent/ports/report-settings-repository.port';
import { ScanRepository } from '../ports/scan-repository.port';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TrackingConsentRepository } from '../../consent/ports/tracking-consent-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class ImportReadingHistoryUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly browserHistory: BrowserHistoryPort,
    private readonly scanRepository: ScanRepository,
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly crashReporter: CrashReporterPort,
    private readonly reportSettings: ReportSettingsRepository,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(): Promise<void> {
    if ((await this.trackingConsent.load()) !== 'granted') {
      return;
    }
    const visits = await this.browserHistory.findVisitsNotYetImported();
    const readings: Reading[] = [];
    const { sendsParseReports } = await this.reportSettings.load();
    for (const visit of visits) {
      const parsedPage = parsePage(visit.page, visit.readAt, 'unknown');
      switch (parsedPage.kind) {
        case 'not-a-scan':
        case 'unrecognized-chapter':
          break;
        case 'unparsed':
          this.telemetry.record(parseMissEvent(parsedPage.page));
          if (sendsParseReports) {
            this.crashReporter.reportUnparsedPage(parsedPage.page);
          }
          break;
        case 'reading':
          readings.push({
            ...parsedPage.reading,
            origin: await this.browserHistory.originOf(visit),
          });
          break;
      }
    }
    await this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      const suggestions = await this.suggestionsRepository.load();
      for (const reading of readings) {
        switch (readingTrustOf(reading, library, suggestions).kind) {
          case 'trusted':
            library.recordReading(reading);
            break;
          case 'needs-confirmation':
            suggestions.suggest(reading, 'history');
            break;
          case 'ignored':
            break;
        }
      }
      await this.scanRepository.save(library);
      await this.suggestionsRepository.save(suggestions);
    });
  }
}
