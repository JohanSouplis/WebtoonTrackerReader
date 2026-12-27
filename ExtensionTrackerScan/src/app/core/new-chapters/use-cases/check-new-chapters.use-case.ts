import {
  hostAfter,
  NewChapter,
  newChaptersOf,
  newlyFoundChapter,
  planChapterChecks,
  REQUEST_SPACING,
  startCheck,
  watchAfter,
} from '../domain/chapter-watch';
import { FetchedPage } from '../domain/fetched-page';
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
    if ((await this.trackingConsent.load()) !== 'granted') {
      return;
    }
    const settings = await this.settingsRepository.load();
    const scans = (await this.trackedScans.load()).snapshot();
    const watches = await this.watchRepository.find(
      scans.map(({ title }) => ScanTitle.of(title)),
    );
    const hosts = new Map(
      await this.hostRepository.find(
        scans.flatMap(({ url }) => siteOf(url) ?? []),
      ),
    );
    const now = this.clock.now();
    const lanes = planChapterChecks(scans, watches, hosts, settings, now);
    const found = await Promise.all(
      lanes.map(async (lane) => {
        const newChapters: NewChapter[] = [];
        let hasFetched = false;
        for (const planned of lane) {
          if ((await this.trackingConsent.load()) !== 'granted') {
            break;
          }
          const { scan, previous } = planned;
          const check = startCheck(planned, hosts.get(scan.site), now);
          let step = check.nextStep();
          let lastPage: FetchedPage | undefined;
          while (step.kind === 'fetch') {
            if (hasFetched) {
              await this.timer.waitAround(REQUEST_SPACING);
            }
            hasFetched = true;
            lastPage = await this.web.fetchPage(step.url);
            check.recordPage(lastPage);
            step = check.nextStep();
          }
          const checkedAt = this.clock.now();
          const watch = watchAfter(
            previous,
            scan,
            step.outcome,
            settings,
            checkedAt,
          );
          const hostChange = hostAfter(step.outcome, step.lessons, checkedAt);
          const isTracked = await this.transactions.perform(async () => {
            const library = await this.trackedScans.load();
            if (!library.tracks(scan.title)) {
              return false;
            }
            await this.watchRepository.save(scan.title, watch);
            return true;
          });
          await this.hostRepository.update(scan.site, hostChange);
          this.telemetry.record(
            chapterCheckEvent(scan.site, step.outcome, watch, lastPage),
          );
          hosts.set(scan.site, hostChange(hosts.get(scan.site)));
          const newChapter = newlyFoundChapter(previous, watch, scan);
          if (newChapter && isTracked) {
            newChapters.push(newChapter);
          }
          if (step.outcome.kind === 'blocked') {
            break;
          }
        }
        return newChapters;
      }),
    );
    const library = await this.trackedScans.load();
    const announced = found
      .flat()
      .filter(({ title }) => library.tracks(ScanTitle.of(title)));
    if (announced.length > 0) {
      await this.alerts.announce(announced);
    }
    const tracked = library.snapshot();
    const watchesNow = await this.watchRepository.find(
      tracked.map(({ title }) => ScanTitle.of(title)),
    );
    await this.alerts.showCount(newChaptersOf(tracked, watchesNow).length);
  }
}
