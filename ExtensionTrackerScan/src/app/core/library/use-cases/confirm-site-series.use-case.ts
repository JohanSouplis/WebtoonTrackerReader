import { ScanTitle } from '../../shared-kernel/scan-title';
import { pendingSeriesEvent } from '../domain/pending-series-event';
import { ScanRepository } from '../ports/scan-repository.port';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { ConfirmedSeries } from './confirm-pending-series.use-case';

export class ConfirmSiteSeriesUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(host: string): Promise<ConfirmedSeries> {
    const { waiting, confirmed } = await this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      const suggestions = await this.suggestionsRepository.load();
      const waiting = suggestions
        .snapshot()
        .pending.filter((series) => series.host === host);
      suggestions.confirmAllFrom(host, library);
      await this.scanRepository.save(library);
      await this.suggestionsRepository.save(suggestions);
      return {
        waiting,
        confirmed: {
          library: library.snapshot(),
          pending: suggestions.snapshot().pending,
        },
      };
    });
    for (const { title } of waiting) {
      this.telemetry.record(
        pendingSeriesEvent(
          { title: ScanTitle.of(title), host },
          { kind: 'as-detected' },
        ),
      );
    }
    return confirmed;
  }
}
