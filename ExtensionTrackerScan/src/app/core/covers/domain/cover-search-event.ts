import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { siteOf } from '../../shared-kernel/site';
import { Cover } from './cover';

export const coverSearchEvent = (
  cover: Cover,
  searchedUrl: string,
): TelemetryEvent =>
  cover.kind === 'found'
    ? { kind: 'cover-search', outcome: `found-${cover.from}` }
    : {
        kind: 'cover-search',
        outcome: 'missing',
        host: siteOf(searchedUrl) ?? 'unknown',
      };
