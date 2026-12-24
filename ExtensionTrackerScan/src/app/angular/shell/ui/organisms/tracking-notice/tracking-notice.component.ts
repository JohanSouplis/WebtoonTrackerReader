import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { BannerComponent } from '../../../../design-system/molecules/banner/banner.component';

export type TrackingProblem = 'off' | 'unknown';

type Notice = {
  readonly heading: string;
  readonly message: string;
  readonly action: string;
};

const NOTICES: Readonly<Record<TrackingProblem, Notice>> = {
  off: {
    heading: 'Tracking is off.',
    message: "What you read isn't added, new chapters aren't checked.",
    action: 'Turn on tracking',
  },
  unknown: {
    heading: "Couldn't read your tracking choice.",
    message: 'Scan Tracker opens once it can.',
    action: 'Retry',
  },
};

@Component({
  selector: 'app-tracking-notice',
  imports: [BannerComponent, MatButtonModule],
  templateUrl: './tracking-notice.component.html',
  styleUrl: './tracking-notice.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackingNoticeComponent {
  readonly problem = input.required<TrackingProblem>();
  readonly acted = output<void>();
  protected readonly notice = computed(() => NOTICES[this.problem()]);
}
