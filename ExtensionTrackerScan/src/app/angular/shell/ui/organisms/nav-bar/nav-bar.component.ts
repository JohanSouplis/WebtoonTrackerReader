import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

const REQUEST_PATH = 'add_website_pattern';

const TABS = [
  { path: '', label: 'Library', icon: 'bookmarks' },
  { path: REQUEST_PATH, label: 'Request a site', icon: 'add_link' },
] as const;

const ABOUT_PATH = 'about';

@Component({
  selector: 'app-nav-bar',
  imports: [MatIconModule, MatTooltipModule],
  templateUrl: './nav-bar.component.html',
  styleUrl: './nav-bar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavBarComponent {
  readonly selectedPath = input.required<string>();
  readonly sitesToSend = input(0);
  readonly navigated = output<string>();
  protected readonly aboutPath = ABOUT_PATH;
  protected readonly isAboutSelected = computed(
    () => this.selectedPath() === ABOUT_PATH,
  );
  protected readonly tabs = computed(() =>
    TABS.map((tab) => ({
      ...tab,
      isSelected: tab.path === this.selectedPath(),
      notice: tab.path === REQUEST_PATH ? this.notice() : undefined,
    })),
  );
  private readonly notice = computed(() => {
    const count = this.sitesToSend();
    return count > 0
      ? `(${count} ${count === 1 ? 'site' : 'sites'} to send)`
      : undefined;
  });
}
