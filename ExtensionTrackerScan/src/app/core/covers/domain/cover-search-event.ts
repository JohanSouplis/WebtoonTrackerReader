import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { Cover } from './cover';

export const coverSearchEvent = (cover: Cover): TelemetryEvent => ({
  kind: 'cover-search',
  outcome: cover.kind === 'found' ? `found-${cover.from}` : 'missing',
});
