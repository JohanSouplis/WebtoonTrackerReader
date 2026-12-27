import { TelemetryEvent } from '../../diagnostics/domain/telemetry';
import { CheckOutcome } from './chapter-check';
import { ChapterWatch } from './chapter-watch';
import { FetchedPage } from './fetched-page';

export const chapterCheckEvent = (
  host: string,
  outcome: CheckOutcome,
  watch: ChapterWatch,
  lastPage: FetchedPage | undefined,
): TelemetryEvent => ({
  kind: 'chapter-check',
  host,
  outcome: watch.kind,
  ...(outcome.kind === 'answered' ? { strategy: outcome.strategy } : {}),
  ...(watch.kind === 'failing' && lastPage?.kind === 'page'
    ? { httpStatus: lastPage.status }
    : {}),
});
