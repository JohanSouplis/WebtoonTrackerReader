import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

const TRACKING_ON = {
  status: 'Tracking is on. If you stop it, your library stays as it is.',
  action: 'Stop tracking',
};

const TRACKING_OFF = {
  status:
    'Tracking is off. Scan Tracker reads no page and no history, and sends nothing by itself. Your library stays as it is.',
  action: 'Turn on tracking',
};

@Component({
  selector: 'app-about-sections',
  imports: [MatButtonModule, MatIconModule, MatSlideToggleModule],
  templateUrl: './about-sections.component.html',
  styleUrl: './about-sections.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutSectionsComponent {
  readonly version = input.required<string>();
  readonly isTracking = input.required<boolean>();
  readonly sendsParseReports = input.required<boolean>();
  readonly ignoredSites = input.required<readonly string[]>();
  readonly stopIgnoringRequested = output<string>();
  readonly trackingToggled = output<boolean>();
  readonly parseReportsToggled = output<boolean>();
  readonly rateRequested = output<void>();
  protected readonly tracking = computed(() =>
    this.isTracking() ? TRACKING_ON : TRACKING_OFF,
  );
  protected readonly privacyPolicyUrl =
    'https://github.com/JohanSouplis/WebtoonTrackerReader/blob/main/PRIVACY.md';
  protected readonly issuesUrl =
    'https://github.com/JohanSouplis/WebtoonTrackerReader/issues';
}
