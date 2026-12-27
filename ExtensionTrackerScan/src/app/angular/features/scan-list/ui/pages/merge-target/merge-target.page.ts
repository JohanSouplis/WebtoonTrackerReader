import {
  ChangeDetectionStrategy,
  Component,
  inject,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  MERGE_PICKER_HEADING_ID,
  MergePickerComponent,
} from '../../organisms/merge-picker/merge-picker.component';
import { ScanListStore } from '../scan-list/scan-list.store';

@Component({
  selector: 'app-merge-target-page',
  imports: [MergePickerComponent],
  templateUrl: './merge-target.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MergeTargetPage {
  private readonly dialog = inject(MatDialog);
  private readonly mergePicker =
    viewChild.required<TemplateRef<unknown>>('mergePicker');
  protected readonly store = inject(ScanListStore);

  pick(source: string): Promise<string | undefined> {
    return new Promise((resolve) => {
      this.dialog
        .open<unknown, string, string>(this.mergePicker(), {
          data: source,
          ariaLabelledBy: MERGE_PICKER_HEADING_ID,
          restoreFocus: false,
          width: '440px',
          maxWidth: 'calc(100vw - 32px)',
        })
        .afterClosed()
        .subscribe(resolve);
    });
  }
}
