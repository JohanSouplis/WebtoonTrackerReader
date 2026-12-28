import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  output,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Rating } from '../../../../../../core/library/domain/rating';
import {
  ScanNotFound,
  SeriesAlreadyTracked,
} from '../../../../../../core/library/domain/scan-library';
import { ScanSnapshot } from '../../../../../../core/library/domain/scan-snapshot';
import { MergedScans } from '../../../../../../core/library-upkeep/domain/scan-merge';
import { ScanTitle } from '../../../../../../core/shared-kernel/scan-title';
import { ClearRatingUseCase } from '../../../../../../core/library/use-cases/clear-rating.use-case';
import {
  DeleteScanUseCase,
  RemovedScan,
} from '../../../../../../core/library-upkeep/use-cases/delete-scan.use-case';
import { MergeScansUseCase } from '../../../../../../core/library-upkeep/use-cases/merge-scans.use-case';
import { RateScanUseCase } from '../../../../../../core/library/use-cases/rate-scan.use-case';
import { RecordNewChapterOpenedUseCase } from '../../../../../../core/store-rating/use-cases/record-new-chapter-opened.use-case';
import { RenameScanUseCase } from '../../../../../../core/library-upkeep/use-cases/rename-scan.use-case';
import { RestoreScanUseCase } from '../../../../../../core/library-upkeep/use-cases/restore-scan.use-case';
import { ToggleFavoriteUseCase } from '../../../../../../core/library/use-cases/toggle-favorite.use-case';
import { UnmergeScansUseCase } from '../../../../../../core/library-upkeep/use-cases/unmerge-scans.use-case';
import { CLOCK } from '../../../../../injection-tokens';
import { PhoneHandoff, ScanRow } from '../../../service/scan-row.vm';
import {
  CONTINUE_ON_PHONE_HEADING_ID,
  ContinueOnPhoneComponent,
} from '../../organisms/continue-on-phone/continue-on-phone.component';
import { ScanRowsComponent } from '../../organisms/scan-rows/scan-rows.component';
import {
  ScanRating,
  ScanRename,
} from '../../organisms/scan-rows/scan-rows.types';
import { ScanListStore } from '../scan-list/scan-list.store';
import { MergeTargetPage } from '../merge-target/merge-target.page';

const UNDO_DURATION_MS = 6000;

const FEEDBACK_DURATION_MS = 3000;

@Component({
  selector: 'app-scan-rows-page',
  imports: [ScanRowsComponent, ContinueOnPhoneComponent, MergeTargetPage],
  templateUrl: './scan-rows.page.html',
  styleUrl: './scan-rows.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScanRowsPage {
  private readonly deleteScan = inject(DeleteScanUseCase);
  private readonly restoreScan = inject(RestoreScanUseCase);
  private readonly renameScan = inject(RenameScanUseCase);
  private readonly mergeScans = inject(MergeScansUseCase);
  private readonly unmergeScans = inject(UnmergeScansUseCase);
  private readonly toggleFavoriteScan = inject(ToggleFavoriteUseCase);
  private readonly rateScan = inject(RateScanUseCase);
  private readonly clearScanRating = inject(ClearRatingUseCase);
  private readonly recordNewChapterOpenedUseCase = inject(
    RecordNewChapterOpenedUseCase,
  );
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly rows = viewChild.required(ScanRowsComponent);
  private readonly mergeTarget = viewChild.required(MergeTargetPage);
  private readonly continueOnPhone =
    viewChild.required<TemplateRef<unknown>>('continueOnPhone');
  protected readonly store = inject(ScanListStore);
  protected readonly now = inject(CLOCK).now();
  readonly outdated = output();
  readonly watchesOutdated = output();

  focus(): void {
    this.rows().focus();
  }

  protected recordNewChapterOpened(): void {
    void this.recordNewChapterOpenedUseCase.execute();
  }

  protected delete(scan: ScanRow): Promise<void> {
    this.store.hide(scan.title);
    return this.update(async () => {
      const { library, removed } = await this.deleteScan.execute(
        ScanTitle.of(scan.title),
      );
      this.offerUndo(removed);
      return library;
    });
  }

  protected toggleFavorite(scan: ScanRow): Promise<void> {
    return this.update(async () => {
      const library = await this.toggleFavoriteScan.execute(
        ScanTitle.of(scan.title),
      );
      this.snackBar.open(
        scan.isFavorite
          ? `Stopped checking “${scan.title}” for new chapters.`
          : `Following “${scan.title}”. We'll check for new chapters.`,
        undefined,
        { duration: FEEDBACK_DURATION_MS },
      );
      return library;
    });
  }

  protected rate({ scan, rating }: ScanRating): Promise<void> {
    return this.update(() =>
      this.rateScan.execute(ScanTitle.of(scan.title), Rating.of(rating)),
    );
  }

  protected clearRating(scan: ScanRow): Promise<void> {
    return this.update(() =>
      this.clearScanRating.execute(ScanTitle.of(scan.title)),
    );
  }

  protected async rename({ scan, title }: ScanRename): Promise<void> {
    try {
      this.store.showLibrary(
        await this.renameScan.execute(
          ScanTitle.of(scan.title),
          ScanTitle.of(title),
        ),
      );
    } catch (error: unknown) {
      if (!(error instanceof SeriesAlreadyTracked)) {
        this.showFailure(error);
        return;
      }
      this.offerMergeInto(scan.title, error.trackedTitle.value);
      this.rows().focusTitle(scan.title);
      return;
    }
    this.snackBar.open(`Renamed to “${title}”`, undefined, {
      duration: FEEDBACK_DURATION_MS,
    });
    this.focusTitleOnceShown(title);
    this.watchesOutdated.emit();
  }

  protected async openMergePicker(scan: ScanRow): Promise<void> {
    const target = await this.mergeTarget().pick(scan.title);
    if (target === undefined) {
      this.rows().focusTitle(scan.title);
      return;
    }
    await this.merge(scan.title, target);
  }

  protected openContinueOnPhone(scan: ScanRow): void {
    this.dialog
      .open<unknown, PhoneHandoff>(this.continueOnPhone(), {
        data: scan.handoff,
        ariaLabelledBy: CONTINUE_ON_PHONE_HEADING_ID,
        restoreFocus: false,
        width: '360px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .subscribe(() => this.rows().focusTitle(scan.title));
  }

  private async merge(source: string, target: string): Promise<void> {
    await this.update(async () => {
      const { library, merged } = await this.mergeScans.execute(
        ScanTitle.of(source),
        ScanTitle.of(target),
      );
      this.offerUnmerge(merged);
      return library;
    });
    this.focusTitleOnceShown(target);
    this.watchesOutdated.emit();
  }

  private focusTitleOnceShown(title: string): void {
    afterNextRender(() => this.rows().focusTitle(title), {
      injector: this.injector,
    });
  }

  private offerMergeInto(source: string, target: string): void {
    this.snackBar
      .open(`“${target}” is already in your library`, 'Merge', {
        duration: UNDO_DURATION_MS,
      })
      .onAction()
      .subscribe(() => {
        this.merge(source, target).catch((error: unknown) =>
          console.error('Error merging the scans:', error),
        );
      });
  }

  private offerUnmerge(merged: MergedScans): void {
    this.snackBar
      .open(`Merged into “${merged.target.scan.title}”`, 'Undo', {
        duration: UNDO_DURATION_MS,
      })
      .onAction()
      .subscribe(() => {
        this.unmerge(merged).catch((error: unknown) =>
          console.error('Error undoing the merge:', error),
        );
      });
  }

  private async unmerge(merged: MergedScans): Promise<void> {
    await this.update(() => this.unmergeScans.execute(merged));
    this.watchesOutdated.emit();
  }

  private offerUndo(removed: RemovedScan): void {
    this.snackBar
      .open(`Removed “${removed.scan.title}”`, 'Undo', {
        duration: UNDO_DURATION_MS,
      })
      .onAction()
      .subscribe(() => {
        this.restore(removed).catch((error: unknown) =>
          console.error('Error restoring the scan:', error),
        );
      });
  }

  private async restore(removed: RemovedScan): Promise<void> {
    await this.update(() => this.restoreScan.execute(removed));
    this.watchesOutdated.emit();
  }

  private async update(command: () => Promise<ScanSnapshot[]>): Promise<void> {
    try {
      this.store.showLibrary(await command());
    } catch (error: unknown) {
      this.showFailure(error);
    }
  }

  private showFailure(error: unknown): void {
    this.snackBar.open(
      error instanceof ScanNotFound
        ? 'This series is no longer in your library. The list is up to date.'
        : "Couldn't save your change. Please try again.",
      'Dismiss',
      { duration: 5000 },
    );
    this.outdated.emit();
  }
}
