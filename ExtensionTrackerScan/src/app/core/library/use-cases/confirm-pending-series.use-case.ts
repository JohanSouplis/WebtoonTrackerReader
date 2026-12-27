import { ScanSnapshot } from '../domain/scan-snapshot';
import {
  PendingSeriesRef,
  PendingSeriesSnapshot,
  SeriesConfirmation,
} from '../domain/series-suggestions';
import { pendingSeriesEvent } from '../domain/pending-series-event';
import { ScanRepository } from '../ports/scan-repository.port';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export type ConfirmedSeries = {
  readonly library: ScanSnapshot[];
  readonly pending: readonly PendingSeriesSnapshot[];
};

export class ConfirmPendingSeriesUseCase {
  constructor(
    private readonly scanRepository: ScanRepository,
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(
    ref: PendingSeriesRef,
    confirmation: SeriesConfirmation,
  ): Promise<ConfirmedSeries> {
    const confirmed = await this.transactions.perform(async () => {
      const library = await this.scanRepository.load();
      const suggestions = await this.suggestionsRepository.load();
      suggestions.confirm(ref, confirmation, library);
      await this.scanRepository.save(library);
      await this.suggestionsRepository.save(suggestions);
      return {
        library: library.snapshot(),
        pending: suggestions.snapshot().pending,
      };
    });
    this.telemetry.record(pendingSeriesEvent(ref, confirmation));
    return confirmed;
  }
}
