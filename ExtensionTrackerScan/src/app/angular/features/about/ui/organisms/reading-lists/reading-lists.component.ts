import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ReadingList } from '../../../../../../core/reading-lists/domain/reading-lists';
import { ReadingListView } from '../../../service/reading-list-view.vm';

@Component({
  selector: 'app-reading-lists',
  imports: [MatIconModule],
  templateUrl: './reading-lists.component.html',
  styleUrl: './reading-lists.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReadingListsComponent {
  readonly lists = input.required<readonly ReadingListView[]>();
  readonly isTracking = input.required<boolean>();
  readonly connectRequested = output<ReadingList>();
  readonly disconnectRequested = output<ReadingList>();
  readonly wholeLibraryRequested = output<ReadingList>();
  protected readonly heading = computed(() =>
    this.lists()
      .map(({ name }) => name)
      .join(' and '),
  );

  protected toggleConnection({ id, kind }: ReadingListView): void {
    if (kind === 'connected') {
      this.disconnectRequested.emit(id);
    } else {
      this.connectRequested.emit(id);
    }
  }

  protected requestWholeLibrary(list: ReadingList, name: HTMLElement): void {
    name.focus();
    this.wholeLibraryRequested.emit(list);
  }
}
