import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { PendingSeriesRef, SeriesConfirmation } from './series-suggestions';

export const pendingSeriesEvent = (
  { title, host }: PendingSeriesRef,
  confirmation: SeriesConfirmation,
): TelemetryEvent => ({
  kind: 'pending-series',
  host,
  outcome:
    confirmation.kind === 'merged'
      ? 'merged'
      : confirmation.kind === 'renamed' && !confirmation.title.equals(title)
        ? 'added-edited'
        : 'added',
});
