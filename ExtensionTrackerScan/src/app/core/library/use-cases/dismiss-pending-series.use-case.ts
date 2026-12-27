import {
  PendingSeriesRef,
  PendingSeriesSnapshot,
} from '../domain/series-suggestions';
import { SeriesSuggestionsRepository } from '../ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export type DismissedSeries = {
  readonly pending: readonly PendingSeriesSnapshot[];
  readonly isSiteIgnored: boolean;
};

export class DismissPendingSeriesUseCase {
  constructor(
    private readonly suggestionsRepository: SeriesSuggestionsRepository,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(ref: PendingSeriesRef): Promise<DismissedSeries> {
    const dismissed = await this.transactions.perform(async () => {
      const suggestions = await this.suggestionsRepository.load();
      suggestions.dismiss(ref);
      await this.suggestionsRepository.save(suggestions);
      return {
        pending: suggestions.snapshot().pending,
        isSiteIgnored: suggestions.ignoredHosts().includes(ref.host),
      };
    });
    this.telemetry.record({
      kind: 'pending-series',
      host: ref.host,
      outcome: 'dismissed',
    });
    return dismissed;
  }
}
