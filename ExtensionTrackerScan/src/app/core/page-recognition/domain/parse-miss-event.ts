import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { siteOf } from '../../shared-kernel/site';
import { VisitedPage } from './parsed-page';

export const parseMissEvent = (page: VisitedPage): TelemetryEvent => ({
  kind: 'parse-miss',
  host: siteOf(page.url) ?? 'unknown',
});
