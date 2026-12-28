import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { ConcludedCheck } from './site-checks';

export const chapterCheckEvent = ({
  scan,
  outcome,
  watch,
  lastPage,
}: ConcludedCheck): TelemetryEvent => ({
  kind: 'chapter-check',
  host: scan.site,
  outcome: watch.kind,
  ...(outcome.kind === 'answered' ? { strategy: outcome.strategy } : {}),
  ...(watch.kind === 'failing' && lastPage?.kind === 'page'
    ? { httpStatus: lastPage.status }
    : {}),
});
