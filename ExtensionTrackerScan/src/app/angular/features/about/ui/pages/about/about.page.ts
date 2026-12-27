import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { ScanTitle } from '../../../../../../core/shared-kernel/scan-title';
import { AnswerRatePromptUseCase } from '../../../../../../core/store-rating/use-cases/answer-rate-prompt.use-case';
import { ChangeParseReportsUseCase } from '../../../../../../core/consent/use-cases/change-parse-reports.use-case';
import { DeclineTrackingConsentUseCase } from '../../../../../../core/consent/use-cases/decline-tracking-consent.use-case';
import { StopIgnoringSiteUseCase } from '../../../../../../core/library/use-cases/stop-ignoring-site.use-case';
import manifest from '../../../../../../../manifest.json';
import {
  CLOCK,
  LIST_ACCOUNT_REPOSITORY,
  OFFERED_READING_LISTS,
  READING_LIST_SYNC,
  REPORT_SETTINGS_REPOSITORY,
  SCAN_REPOSITORY,
  SERIES_LINK_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  STORE_LISTING,
} from '../../../../../injection-tokens';
import { TrackingConsentStore } from '../../../../../shared/ui/tracking-consent/tracking-consent.store';
import { readingListViewsOf } from '../../../service/reading-list-view.vm';
import { AboutSectionsComponent } from '../../organisms/about-sections/about-sections.component';
import { ReadingListsComponent } from '../../organisms/reading-lists/reading-lists.component';
import { AboutStore } from './about.store';

@Component({
  selector: 'app-about',
  imports: [AboutSectionsComponent, ReadingListsComponent],
  templateUrl: './about.page.html',
  styleUrl: './about.page.css',
  providers: [AboutStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPage implements OnInit {
  private readonly settingsRepository = inject(REPORT_SETTINGS_REPOSITORY);
  private readonly changeParseReports = inject(ChangeParseReportsUseCase);
  private readonly declineTrackingConsent = inject(
    DeclineTrackingConsentUseCase,
  );
  private readonly suggestionsRepository = inject(
    SERIES_SUGGESTIONS_REPOSITORY,
  );
  private readonly stopIgnoringSiteUseCase = inject(StopIgnoringSiteUseCase);
  private readonly answerRatePrompt = inject(AnswerRatePromptUseCase);
  private readonly storeListing = inject(STORE_LISTING);
  private readonly offeredReadingLists = inject(OFFERED_READING_LISTS);
  private readonly listAccountRepository = inject(LIST_ACCOUNT_REPOSITORY);
  private readonly seriesLinkRepository = inject(SERIES_LINK_REPOSITORY);
  private readonly scanRepository = inject(SCAN_REPOSITORY);
  private readonly clock = inject(CLOCK);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly readingListSync = inject(READING_LIST_SYNC);
  protected readonly store = inject(AboutStore);
  protected readonly consentStore = inject(TrackingConsentStore);
  protected readonly version = manifest.version;

  ngOnInit(): void {
    this.settingsRepository
      .load()
      .then((settings) => this.store.showReportSettings(settings))
      .catch((error: unknown) =>
        console.error('Error retrieving the report settings:', error),
      );
    this.suggestionsRepository
      .load()
      .then((suggestions) =>
        this.store.showIgnoredSites(suggestions.ignoredHosts()),
      )
      .catch((error: unknown) =>
        console.error('Error retrieving the ignored sites:', error),
      );
    this.destroyRef.onDestroy(
      this.readingListSync.onChange(() => this.refreshReadingLists()),
    );
    this.refreshReadingLists();
  }

  protected async stopIgnoringSite(host: string): Promise<void> {
    this.store.showIgnoredSites(
      await this.stopIgnoringSiteUseCase.execute(host),
    );
  }

  protected async toggleTracking(isWanted: boolean): Promise<void> {
    if (isWanted) {
      this.consentStore.ask(await this.settingsRepository.load());
      return;
    }
    this.consentStore.showAnswer(await this.declineTrackingConsent.execute());
  }

  protected async toggleParseReports(isWanted: boolean): Promise<void> {
    this.store.showReportSettings(
      await this.changeParseReports.execute(isWanted),
    );
  }

  protected async openReviews(): Promise<void> {
    await this.answerRatePrompt.execute('rate');
    this.storeListing.openReviews();
  }

  private refreshReadingLists(): void {
    this.showReadingLists().catch((error: unknown) =>
      console.error('Error retrieving the reading lists:', error),
    );
  }

  private async showReadingLists(): Promise<void> {
    const accounts = await this.listAccountRepository.load();
    const scans = (await this.scanRepository.load()).snapshot();
    const titles = scans.map(({ title }) => ScanTitle.of(title));
    const links = await Promise.all(
      this.offeredReadingLists.map(
        async ({ id }) =>
          [id, await this.seriesLinkRepository.find(id, titles)] as const,
      ),
    );
    this.store.showReadingLists(
      readingListViewsOf(
        this.offeredReadingLists,
        { accounts, links: new Map(links), scans },
        this.clock.now(),
      ),
    );
  }
}
