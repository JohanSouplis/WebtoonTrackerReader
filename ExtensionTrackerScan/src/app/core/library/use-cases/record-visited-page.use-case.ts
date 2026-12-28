import { parsePage } from '../../page-recognition/domain/page-title-parser';
import { PageSignals } from '../../page-recognition/domain/parsed-page';
import { readingTrustOf } from '../domain/reading-trust';
import { seriesPageUrlOf } from '../../page-recognition/domain/series-page';
import { parseMissEvent } from '../../page-recognition/domain/parse-miss-event';
import { ClockPort } from '../../platform/ports/clock.port';
import { CrashReporterPort } from '../../page-recognition/ports/crash-reporter.port';
import { ReportSettingsRepository } from '../../consent/ports/report-settings-repository.port';
import { ScanRepository } from '../ports/scan-repository.port';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TrackingConsentRepository } from '../../consent/ports/tracking-consent-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { UnrecognizedSitesRepository } from '../../page-recognition/ports/unrecognized-sites-repository.port';

export class RecordVisitedPageUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly scanRepository: ScanRepository,
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly unrecognizedSitesRepository: UnrecognizedSitesRepository,
    private readonly crashReporter: CrashReporterPort,
    private readonly reportSettings: ReportSettingsRepository,
    private readonly clock: ClockPort,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(page: PageSignals): Promise<void> {
    if ((await this.trackingConsent.load()) !== 'granted') {
      return;
    }
    const parsedPage = parsePage(page, this.clock.now(), 'this-device');
    switch (parsedPage.kind) {
      case 'not-a-scan':
        return;
      case 'unrecognized-chapter': {
        const { url } = parsedPage.page;
        const isSiteFollowed = await this.transactions.perform(async () => {
          const library = await this.scanRepository.load();
          if (library.tracksSeriesOnSiteOf(url)) {
            return true;
          }
          const suggestions = await this.suggestionsRepository.load();
          if (
            !page.isEmbedded &&
            !page.isIncognito &&
            !suggestions.foundSeriesOnSiteOf(url)
          ) {
            const sites = await this.unrecognizedSitesRepository.load();
            sites.notice(url);
            await this.unrecognizedSitesRepository.save(sites);
          }
          return false;
        });
        if (isSiteFollowed) {
          this.telemetry.record(parseMissEvent(parsedPage.page));
        }
        return;
      }
      case 'unparsed':
        this.telemetry.record(parseMissEvent(parsedPage.page));
        if ((await this.reportSettings.load()).sendsParseReports) {
          this.crashReporter.reportUnparsedPage(parsedPage.page);
        }
        return;
      case 'reading': {
        const reading = {
          ...parsedPage.reading,
          seriesUrl: seriesPageUrlOf(page, parsedPage.reading.title),
        };
        return this.transactions.perform(async () => {
          const library = await this.scanRepository.load();
          const suggestions = await this.suggestionsRepository.load();
          switch (readingTrustOf(reading, library, suggestions).kind) {
            case 'trusted':
              library.recordReading(reading);
              await this.scanRepository.save(library);
              break;
            case 'needs-confirmation':
              suggestions.suggest(reading, 'page');
              await this.suggestionsRepository.save(suggestions);
              break;
            case 'ignored':
              break;
          }
          const sites = await this.unrecognizedSitesRepository.load();
          sites.forget(reading.url);
          await this.unrecognizedSitesRepository.save(sites);
        });
      }
    }
  }
}
