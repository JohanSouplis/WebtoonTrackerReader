import { announcedAmong, newChaptersOf } from '../domain/chapter-watch';
import { planSiteChecks, REQUEST_SPACING } from '../domain/site-checks';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { siteOf } from '../../shared-kernel/site';
import { chapterCheckEvent } from '../domain/chapter-check-event';
import { ChapterWatchRepository } from '../ports/chapter-watch-repository.port';
import { ClockPort } from '../../platform/ports/clock.port';
import { HostProfileRepository } from '../ports/host-profile-repository.port';
import { NewChapterAlertsPort } from '../ports/new-chapter-alerts.port';
import { TrackedScansPort } from '../../library/ports/tracked-scans.port';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TimerPort } from '../../platform/ports/timer.port';
import { TrackingConsentRepository } from '../../consent/ports/tracking-consent-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { WatchSettingsRepository } from '../ports/watch-settings-repository.port';
import { WebPagePort } from '../ports/web-page.port';

export class CheckNewChaptersUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly trackedScans: TrackedScansPort,
    private readonly watchRepository: ChapterWatchRepository,
    private readonly hostRepository: HostProfileRepository,
    private readonly settingsRepository: WatchSettingsRepository,
    private readonly web: WebPagePort,
    private readonly timer: TimerPort,
    private readonly alerts: NewChapterAlertsPort,
    private readonly clock: ClockPort,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(): Promise<void> {
    const isTracking = async (): Promise<boolean> =>
      (await this.trackingConsent.load()) === 'granted';
    if (!(await isTracking())) {
      return;
    }
    const settings = await this.settingsRepository.load();
    const scans = (await this.trackedScans.load()).snapshot();
    const watches = await this.watchRepository.find(
      scans.map(({ title }) => ScanTitle.of(title)),
    );
    const hosts = await this.hostRepository.find(
      scans.flatMap(({ url }) => siteOf(url) ?? []),
    );
    const sites = planSiteChecks(
      scans,
      watches,
      hosts,
      settings,
      this.clock.now(),
    );
    await Promise.all(
      sites.map(async (site) => {
        let step = site.nextStep(this.clock.now());
        while (step.kind !== 'over') {
          if (step.kind === 'fetch' && !step.isFirstRequest) {
            await this.timer.waitAround(REQUEST_SPACING);
          }
          if (!(await isTracking())) {
            return;
          }
          switch (step.kind) {
            case 'fetch':
              site.recordPage(await this.web.fetchPage(step.url));
              break;
            case 'conclude': {
              const { scan, watch, hostChange } = step;
              await this.transactions.perform(async () => {
                if ((await this.trackedScans.load()).tracks(scan.title)) {
                  await this.watchRepository.save(scan.title, watch);
                }
              });
              await this.hostRepository.update(scan.site, hostChange);
              this.telemetry.record(chapterCheckEvent(step));
              site.recordConclusion(step);
              break;
            }
          }
          step = site.nextStep(this.clock.now());
        }
      }),
    );
    if (!(await isTracking())) {
      return;
    }
    const newChapters = await this.transactions.perform(async () => {
      const scansNow = (await this.trackedScans.load()).snapshot();
      return newChaptersOf(
        scansNow,
        await this.watchRepository.find(
          scansNow.map(({ title }) => ScanTitle.of(title)),
        ),
      );
    });
    const announced = announcedAmong(
      newChapters,
      sites.flatMap((site) => site.newChapters()),
    );
    if (announced.length > 0) {
      await this.alerts.announce(announced);
    }
    await this.alerts.showCount(newChapters.length);
  }
}
