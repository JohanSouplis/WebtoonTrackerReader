import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ReportSettings } from '../../../../../core/consent/domain/report-settings';

@Component({
  selector: 'app-tracking-consent',
  imports: [MatButtonModule, MatIconModule, MatSlideToggleModule],
  templateUrl: './tracking-consent.component.html',
  styleUrl: './tracking-consent.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackingConsentComponent implements AfterViewInit {
  readonly reportSettings = input.required<ReportSettings>();
  readonly agreed = output<ReportSettings>();
  readonly declined = output<void>();
  private readonly heading =
    viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly privacyPolicyUrl =
    'https://github.com/JohanSouplis/WebtoonTrackerReader/blob/main/PRIVACY.md';

  ngAfterViewInit(): void {
    this.heading().nativeElement.focus();
  }
}
