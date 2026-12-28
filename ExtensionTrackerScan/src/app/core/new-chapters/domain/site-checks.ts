import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { siteOf } from '../../shared-kernel/site';
import {
  ChapterCheck,
  CheckOutcome,
  currentLessons,
  WatchedScan,
} from './chapter-check';
import {
  ChapterWatch,
  ChapterWatches,
  dueTimeOf,
  lastKnownOf,
  NewChapter,
  newlyFoundChapter,
  watchAfter,
  watchOnSite,
  WatchSettings,
} from './chapter-watch';
import { FetchedPage } from './fetched-page';
import {
  hostAfter,
  HostChange,
  HostProfile,
  HostProfiles,
  isBackingOff,
} from './host-profile';

type PlannedCheck = {
  readonly scan: WatchedScan;
  readonly previous?: ChapterWatch;
};

export type ConcludedCheck = {
  readonly kind: 'conclude';
  readonly scan: WatchedScan;
  readonly outcome: CheckOutcome;
  readonly watch: ChapterWatch;
  readonly hostChange: HostChange;
  readonly lastPage?: FetchedPage;
};

type SiteStep =
  | {
      readonly kind: 'fetch';
      readonly url: string;
      readonly isFirstRequest: boolean;
    }
  | ConcludedCheck
  | { readonly kind: 'over' };

const CHECKS_PER_SWEEP = 50;

export const REQUEST_SPACING = { atLeastMs: 3000, jitterMs: 2000 };

export class SiteChecks {
  private readonly found: NewChapter[] = [];
  private readonly waiting: PlannedCheck[];
  private current?: ChapterCheck;
  private lastPage?: FetchedPage;
  private hasRequested = false;

  constructor(
    planned: readonly PlannedCheck[],
    private host: HostProfile | undefined,
    private readonly settings: WatchSettings,
    private readonly startedAt: Date,
  ) {
    this.waiting = [...planned];
  }

  nextStep(now: Date): SiteStep {
    const [planned] = this.waiting;
    if (!planned) {
      return { kind: 'over' };
    }
    this.current ??= this.start(planned);
    const step = this.current.nextStep();
    if (step.kind === 'fetch') {
      return {
        kind: 'fetch',
        url: step.url,
        isFirstRequest: !this.hasRequested,
      };
    }
    const { outcome, lessons } = step;
    return {
      kind: 'conclude',
      scan: planned.scan,
      outcome,
      watch: watchAfter(
        planned.previous,
        planned.scan,
        outcome,
        this.settings,
        now,
      ),
      hostChange: hostAfter(outcome, lessons, now),
      lastPage: this.lastPage,
    };
  }

  recordPage(page: FetchedPage): void {
    this.hasRequested = true;
    this.lastPage = page;
    this.current?.recordPage(page);
  }

  recordConclusion({ scan, outcome, watch, hostChange }: ConcludedCheck): void {
    const planned = this.waiting.shift();
    const newChapter = newlyFoundChapter(planned?.previous, watch, scan);
    if (newChapter) {
      this.found.push(newChapter);
    }
    if (outcome.kind === 'blocked') {
      this.waiting.length = 0;
    }
    this.host = hostChange(this.host);
    this.current = undefined;
    this.lastPage = undefined;
  }

  newChapters(): readonly NewChapter[] {
    return this.found;
  }

  private start({ scan, previous }: PlannedCheck): ChapterCheck {
    return new ChapterCheck(
      scan,
      Math.max(scan.chapter, lastKnownOf(previous)?.latest ?? scan.chapter),
      currentLessons(this.host?.lessons ?? {}, this.startedAt),
    );
  }
}

export const planSiteChecks = (
  scans: readonly ScanSnapshot[],
  watches: ChapterWatches,
  hosts: HostProfiles,
  settings: WatchSettings,
  now: Date,
): SiteChecks[] => {
  if (settings.checkEvery === 'off') {
    return [];
  }
  const plannedBySite = new Map<string, PlannedCheck[]>();
  scans
    .flatMap((scan) => {
      const site = siteOf(scan.url);
      if (!scan.isFavorite || !site || isBackingOff(hosts.get(site), now)) {
        return [];
      }
      const previous = watchOnSite(watches, scan);
      const dueTime = dueTimeOf(previous, settings);
      return dueTime <= now.getTime()
        ? [{ scan, site, previous, dueTime }]
        : [];
    })
    .sort((a, b) => a.dueTime - b.dueTime)
    .slice(0, CHECKS_PER_SWEEP)
    .forEach(({ scan, site, previous }) => {
      const planned: PlannedCheck = {
        scan: {
          title: ScanTitle.of(scan.title),
          site,
          chapter: scan.chapter,
          url: scan.url,
          seriesUrl: scan.seriesUrl,
        },
        previous,
      };
      plannedBySite.set(site, [...(plannedBySite.get(site) ?? []), planned]);
    });
  return [...plannedBySite].map(
    ([site, planned]) =>
      new SiteChecks(planned, hosts.get(site), settings, now),
  );
};
