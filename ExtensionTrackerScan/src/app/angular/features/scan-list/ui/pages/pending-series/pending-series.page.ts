import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  output,
  viewChild,
} from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ScanTitle } from '../../../../../../core/shared-kernel/scan-title';
import {
  PendingSeriesNotFound,
  PendingSeriesRef,
  SeriesConfirmation,
} from '../../../../../../core/library/domain/series-suggestions';
import { ConfirmPendingSeriesUseCase } from '../../../../../../core/library/use-cases/confirm-pending-series.use-case';
import { ConfirmSiteSeriesUseCase } from '../../../../../../core/library/use-cases/confirm-site-series.use-case';
import { DismissPendingSeriesUseCase } from '../../../../../../core/library/use-cases/dismiss-pending-series.use-case';
import { StopIgnoringSiteUseCase } from '../../../../../../core/library/use-cases/stop-ignoring-site.use-case';
import {
  CLOCK,
  LIBRARY_CHANGES,
  SERIES_SUGGESTIONS_REPOSITORY,
} from '../../../../../injection-tokens';
import { PendingSeriesCard } from '../../../service/pending-series.vm';
import { PendingSeriesComponent } from '../../organisms/pending-series/pending-series.component';
import { PendingSeriesRename } from '../../organisms/pending-series/pending-series.types';
import { ScanListStore } from '../scan-list/scan-list.store';
import { MergeTargetPage } from '../merge-target/merge-target.page';

const UNDO_DURATION_MS = 6000;

const FEEDBACK_DURATION_MS = 3000;

const pendingRefOf = ({
  title,
  host,
}: PendingSeriesCard): PendingSeriesRef => ({
  title: ScanTitle.of(title),
  host,
});

@Component({
  selector: 'app-pending-series-page',
  imports: [PendingSeriesComponent, MergeTargetPage],
  templateUrl: './pending-series.page.html',
  styleUrl: './pending-series.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingSeriesPage implements OnInit {
  private readonly suggestionsRepository = inject(
    SERIES_SUGGESTIONS_REPOSITORY,
  );
  private readonly confirmPendingSeries = inject(ConfirmPendingSeriesUseCase);
  private readonly confirmSiteSeries = inject(ConfirmSiteSeriesUseCase);
  private readonly dismissPendingSeries = inject(DismissPendingSeriesUseCase);
  private readonly stopIgnoringSite = inject(StopIgnoringSiteUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly libraryChanges = inject(LIBRARY_CHANGES);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pendingSeries = viewChild(PendingSeriesComponent);
  private readonly mergeTarget = viewChild.required(MergeTargetPage);
  protected readonly store = inject(ScanListStore);
  protected readonly now = inject(CLOCK).now();
  readonly emptied = output();
  readonly outdated = output();

  ngOnInit(): void {
    this.destroyRef.onDestroy(
      this.libraryChanges.onChange(() => {
        if (!this.store.hasPendingSeries()) {
          this.showPendingOrLog();
        }
      }),
    );
    this.showPendingOrLog();
  }

  protected addSeries(card: PendingSeriesCard): Promise<void> {
    return this.confirm(
      card,
      { kind: 'as-detected' },
      `Added “${card.title}” to your library`,
    );
  }

  protected addSeriesAs({ card, title }: PendingSeriesRename): Promise<void> {
    return this.confirm(
      card,
      { kind: 'renamed', title: ScanTitle.of(title) },
      `Added “${title}” to your library`,
    );
  }

  protected async mergeSeries(card: PendingSeriesCard): Promise<void> {
    const target = await this.mergeTarget().pick(card.title);
    if (target === undefined) {
      this.pendingSeries()?.focusCard(card);
      return;
    }
    await this.confirm(
      card,
      { kind: 'merged', into: ScanTitle.of(target) },
      `Merged into “${target}”`,
    );
  }

  protected async addSiteSeries(host: string): Promise<void> {
    const count =
      this.store.pendingGroups().find((group) => group.host === host)?.cards
        .length ?? 0;
    try {
      const { library, pending } = await this.confirmSiteSeries.execute(host);
      this.store.showLibrary(library);
      this.store.showPending(pending);
    } catch (error: unknown) {
      await this.showPendingFailure(error);
      return;
    }
    this.snackBar.open(`Added ${count} series from ${host}`, undefined, {
      duration: FEEDBACK_DURATION_MS,
    });
    this.leaveWhenNoSeriesWaits();
  }

  protected async dismissSeries(card: PendingSeriesCard): Promise<void> {
    try {
      const { pending, isSiteIgnored } =
        await this.dismissPendingSeries.execute(pendingRefOf(card));
      this.store.showPending(pending);
      if (isSiteIgnored) {
        this.offerToKeepSuggesting(card.host);
      }
    } catch (error: unknown) {
      await this.showPendingFailure(error);
      return;
    }
    this.leaveWhenNoSeriesWaits();
  }

  private async confirm(
    card: PendingSeriesCard,
    confirmation: SeriesConfirmation,
    feedback: string,
  ): Promise<void> {
    try {
      const { library, pending } = await this.confirmPendingSeries.execute(
        pendingRefOf(card),
        confirmation,
      );
      this.store.showLibrary(library);
      this.store.showPending(pending);
    } catch (error: unknown) {
      await this.showPendingFailure(error);
      return;
    }
    this.snackBar.open(feedback, undefined, {
      duration: FEEDBACK_DURATION_MS,
    });
    this.leaveWhenNoSeriesWaits();
  }

  private offerToKeepSuggesting(host: string): void {
    this.snackBar
      .open(
        `Scan Tracker won't suggest new series from ${host} anymore`,
        'Keep suggesting',
        { duration: UNDO_DURATION_MS },
      )
      .onAction()
      .subscribe(() => {
        this.stopIgnoringSite
          .execute(host)
          .catch((error: unknown) =>
            console.error('Error suggesting the site again:', error),
          );
      });
  }

  private async showPendingFailure(error: unknown): Promise<void> {
    this.snackBar.open(
      error instanceof PendingSeriesNotFound
        ? 'This series no longer waits for you. The list is up to date.'
        : "Couldn't save your change. Please try again.",
      'Dismiss',
      { duration: 5000 },
    );
    await this.showPending();
    this.outdated.emit();
  }

  private async showPending(): Promise<void> {
    this.store.showPending(
      (await this.suggestionsRepository.load()).snapshot().pending,
    );
  }

  private showPendingOrLog(): void {
    this.showPending().catch((error: unknown) =>
      console.error('Error retrieving the new series to confirm:', error),
    );
  }

  private leaveWhenNoSeriesWaits(): void {
    if (!this.store.hasPendingSeries()) {
      this.emptied.emit();
    }
  }
}
