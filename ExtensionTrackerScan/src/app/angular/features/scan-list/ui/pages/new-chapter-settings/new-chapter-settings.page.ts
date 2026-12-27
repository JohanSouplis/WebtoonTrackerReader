import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CheckFrequency } from '../../../../../../core/new-chapters/domain/chapter-watch';
import { ChangeCheckIntervalUseCase } from '../../../../../../core/new-chapters/use-cases/change-check-interval.use-case';
import {
  NOTIFICATION_PERMISSION,
  WATCH_SETTINGS_REPOSITORY,
} from '../../../../../injection-tokens';
import { NewChapterSettingsComponent } from '../../organisms/new-chapter-settings/new-chapter-settings.component';
import { ScanListStore } from '../scan-list/scan-list.store';

const REFUSED_ALERTS_DURATION_MS = 12000;

@Component({
  selector: 'app-new-chapter-settings-page',
  imports: [NewChapterSettingsComponent],
  templateUrl: './new-chapter-settings.page.html',
  styleUrl: './new-chapter-settings.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewChapterSettingsPage implements OnInit {
  private readonly settingsRepository = inject(WATCH_SETTINGS_REPOSITORY);
  private readonly notificationPermission = inject(NOTIFICATION_PERMISSION);
  private readonly changeCheckInterval = inject(ChangeCheckIntervalUseCase);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly store = inject(ScanListStore);

  ngOnInit(): void {
    this.showSettings().catch((error: unknown) =>
      console.error('Error retrieving the new chapter settings:', error),
    );
  }

  protected async chooseInterval(checkEvery: CheckFrequency): Promise<void> {
    this.store.showSettings(await this.changeCheckInterval.execute(checkEvery));
  }

  protected async toggleNotifications(isWanted: boolean): Promise<void> {
    if (isWanted) {
      const isGranted = await this.notificationPermission.request();
      this.store.showSettings({ areNotificationsOn: isGranted });
      if (!isGranted) {
        this.snackBar.open(
          "Chrome didn't allow notifications, so alerts stay off. Turn them on again and choose Allow. If Chrome doesn't ask, allow notifications for Chrome in your system settings.",
          'Dismiss',
          { duration: REFUSED_ALERTS_DURATION_MS },
        );
      }
      return;
    }
    await this.notificationPermission.remove();
    this.store.showSettings({ areNotificationsOn: false });
  }

  private async showSettings(): Promise<void> {
    const { checkEvery } = await this.settingsRepository.load();
    this.store.showSettings({
      checkEvery,
      areNotificationsOn: await this.notificationPermission.isGranted(),
    });
  }
}
