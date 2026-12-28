import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  Injector,
  OnInit,
  untracked,
  viewChild,
} from '@angular/core';
import { ScanTitle } from '../../../../../../core/shared-kernel/scan-title';
import {
  CHAPTER_WATCH_REPOSITORY,
  COVER_BACKFILL,
  COVER_REPOSITORY,
  LIBRARY_CHANGES,
  SCAN_REPOSITORY,
} from '../../../../../injection-tokens';
import { ScanFiltersComponent } from '../../organisms/scan-filters/scan-filters.component';
import { ScanSortBarComponent } from '../../organisms/scan-sort-bar/scan-sort-bar.component';
import { ScanListStore } from './scan-list.store';
import { RatePromptPage } from '../rate-prompt/rate-prompt.page';
import { PendingSeriesPage } from '../pending-series/pending-series.page';
import { ScanRowsPage } from '../scan-rows/scan-rows.page';
import { NewChapterSettingsPage } from '../new-chapter-settings/new-chapter-settings.page';

@Component({
  selector: 'app-scan-list',
  imports: [
    NewChapterSettingsPage,
    PendingSeriesPage,
    RatePromptPage,
    ScanFiltersComponent,
    ScanRowsPage,
    ScanSortBarComponent,
  ],
  templateUrl: './scan-list.page.html',
  styleUrl: './scan-list.page.css',
  providers: [ScanListStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScanListPage implements OnInit {
  private readonly scanRepository = inject(SCAN_REPOSITORY);
  private readonly coverRepository = inject(COVER_REPOSITORY);
  private readonly coverBackfill = inject(COVER_BACKFILL);
  private readonly watchRepository = inject(CHAPTER_WATCH_REPOSITORY);
  private readonly libraryChanges = inject(LIBRARY_CHANGES);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly rows = viewChild.required(ScanRowsPage);
  protected readonly store = inject(ScanListStore);

  constructor() {
    effect(() => {
      const titles = this.store.shownTitles();
      untracked(() => {
        this.showCovers(titles).catch((error: unknown) =>
          console.error('Error retrieving the covers:', error),
        );
      });
    });
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(
      this.libraryChanges.onChange(() => {
        if (this.store.isLibraryEmpty()) {
          this.showLibrary().catch((error: unknown) =>
            console.error('Error retrieving the first series:', error),
          );
        }
      }),
    );
    void this.loadLibrary();
  }

  protected async loadLibrary(): Promise<void> {
    this.store.showLoading();
    try {
      await this.showLibrary();
    } catch (error: unknown) {
      console.error('Error retrieving the library:', error);
      this.store.showLoadFailure();
    }
  }

  protected refreshWatches(): void {
    this.showWatches().catch((error: unknown) =>
      console.error('Error retrieving the new chapters:', error),
    );
  }

  protected focusRowsOnceShown(): void {
    afterNextRender(() => this.rows().focus(), { injector: this.injector });
  }

  private async showCovers(titles: readonly string[]): Promise<void> {
    if (titles.length === 0) {
      return;
    }
    await this.showCoversOf(titles);
    const uncovered = this.store.uncoveredTitles();
    if (uncovered.length === 0) {
      return;
    }
    await this.coverBackfill.backfillCovers(uncovered, () => {
      this.showCoversOf(uncovered).catch((error: unknown) =>
        console.error('Error retrieving the covers:', error),
      );
    });
  }

  private async showCoversOf(titles: readonly string[]): Promise<void> {
    this.store.showCovers(
      titles,
      await this.coverRepository.find(titles.map(ScanTitle.of)),
    );
  }

  private async showLibrary(): Promise<void> {
    this.store.showLibrary((await this.scanRepository.load()).snapshot());
    await this.showWatches();
  }

  private async showWatches(): Promise<void> {
    this.store.showWatches(
      await this.watchRepository.find(this.store.libraryTitles()),
    );
  }
}
