import { settleCover } from '../domain/cover';
import { planCoverBackfill } from '../domain/cover-search';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { coverSearchEvent } from '../domain/cover-search-event';
import { ClockPort } from '../../platform/ports/clock.port';
import { CoverImagePort } from '../ports/cover-image.port';
import { CoverRepository } from '../ports/cover-repository.port';
import { PageReaderPort } from '../../page-recognition/ports/page-reader.port';
import { TrackedScansPort } from '../../library/ports/tracked-scans.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { TrackingConsentRepository } from '../../consent/ports/tracking-consent-repository.port';

export class BackfillCoversUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly trackedScans: TrackedScansPort,
    private readonly coverRepository: CoverRepository,
    private readonly pageReader: PageReaderPort,
    private readonly coverImages: CoverImagePort,
    private readonly clock: ClockPort,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(titles: readonly ScanTitle[]): Promise<void> {
    if ((await this.trackingConsent.load()) !== 'granted') {
      return;
    }
    const now = this.clock.now();
    const library = await this.trackedScans.load();
    const covers = await this.coverRepository.find(titles);
    const lanes = planCoverBackfill(library.snapshot(), titles, covers, now);
    await Promise.all(
      lanes.map(async (searches) => {
        for (const search of searches) {
          let step = search.nextStep();
          while (step.kind !== 'done') {
            if (step.kind === 'download') {
              search.recordImage(
                await this.coverImages.download(step.candidate),
              );
            } else {
              search.recordPage(await this.pageReader.read(step.url));
            }
            step = search.nextStep();
          }
          const { cover } = step;
          await this.transactions.perform(async () => {
            if ((await this.trackedScans.load()).tracks(search.title)) {
              await this.coverRepository.update(
                search.title,
                settleCover(cover),
              );
            }
          });
          this.telemetry.record(coverSearchEvent(cover, search.searchedUrl));
        }
      }),
    );
  }
}
