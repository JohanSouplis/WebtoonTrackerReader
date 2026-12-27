import {
  dueRefreshToken,
  sessionEnded,
  sessionOf,
  sessionRenewed,
  usesSession,
} from '../domain/list-account';
import {
  afterRead,
  afterSave,
  afterSearch,
  firstStep,
  LIST_REQUEST_SPACING,
  seriesDue,
  seriesOfOnePass,
} from '../domain/list-sync';
import { ReadingList } from '../domain/reading-lists';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { ClockPort } from '../../platform/ports/clock.port';
import { ListAccountRepository } from '../ports/list-account-repository.port';
import { ReadingListPort } from '../ports/reading-list.port';
import { TrackedScansPort } from '../../library/ports/tracked-scans.port';
import { SeriesLinkRepository } from '../ports/series-link-repository.port';
import { TimerPort } from '../../platform/ports/timer.port';
import { TrackingConsentRepository } from '../../consent/ports/tracking-consent-repository.port';

export class SyncReadingListsUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly accountRepository: ListAccountRepository,
    private readonly trackedScans: TrackedScansPort,
    private readonly linkRepository: SeriesLinkRepository,
    private readonly readingLists: ReadonlyMap<ReadingList, ReadingListPort>,
    private readonly timer: TimerPort,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<void> {
    if ((await this.trackingConsent.load()) !== 'granted') {
      return;
    }
    const accounts = await this.accountRepository.load();
    const lanes = [...this.readingLists].flatMap(([list, port]) => {
      const account = accounts.get(list);
      return account?.kind === 'connected' ? [{ list, port, account }] : [];
    });
    if (lanes.length === 0) {
      return;
    }
    const scans = (await this.trackedScans.load()).snapshot();
    const titles = scans.map(({ title }) => ScanTitle.of(title));
    const now = this.clock.now();
    const passes = await Promise.allSettled(
      lanes.map(async ({ list, port, account }) => {
        let { session } = account;
        let hasRequested = false;
        const refreshToken = dueRefreshToken(session, now);
        if (refreshToken) {
          const renewal = await port.renewSession(refreshToken);
          hasRequested = true;
          if (renewal.kind === 'unavailable') {
            return;
          }
          if (renewal.kind !== 'answered') {
            await this.accountRepository.update(list, sessionEnded(session));
            return;
          }
          const renewed = sessionOf(renewal.value, now);
          await this.accountRepository.update(
            list,
            sessionRenewed(session, renewed),
          );
          session = renewed;
        }
        const mayContinue = async (): Promise<boolean> =>
          (await this.trackingConsent.load()) === 'granted' &&
          usesSession((await this.accountRepository.load()).get(list), session);
        const links = await this.linkRepository.find(list, titles);
        const due = seriesOfOnePass(
          seriesDue(scans, links, account.syncsSince, now),
        );
        for (const series of due) {
          let step = firstStep(series);
          while (step.kind !== 'settled' && step.kind !== 'interrupted') {
            if (hasRequested) {
              await this.timer.waitAround(LIST_REQUEST_SPACING);
            }
            hasRequested = true;
            if (!(await mayContinue())) {
              return;
            }
            const { accessToken } = session;
            switch (step.kind) {
              case 'search': {
                const answer = await port.search(step.title, accessToken);
                step = afterSearch(series, answer, now);
                break;
              }
              case 'read': {
                const answer = await port.findSeries(step.mediaId, accessToken);
                step = afterRead(series, answer, now);
                break;
              }
              case 'save': {
                const { mediaId, update } = step;
                const answer = await port.saveProgress(
                  mediaId,
                  update,
                  accessToken,
                );
                step = afterSave(series, mediaId, answer, now);
                break;
              }
            }
          }
          if (step.kind === 'interrupted') {
            if (step.by === 'session-expired') {
              await this.accountRepository.update(list, sessionEnded(session));
            }
            return;
          }
          if (!(await mayContinue())) {
            return;
          }
          await this.linkRepository.save(list, series.title, step.link);
        }
      }),
    );
    for (const pass of passes) {
      if (pass.status === 'rejected') {
        throw pass.reason;
      }
    }
  }
}
