import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { UnrecognizedSite } from '../../../../../../core/page-recognition/domain/unrecognized-sites';
import { MonogramComponent } from '../../../../../design-system/atoms/monogram/monogram.component';
import { SiteAnswer } from '../../../service/site-request.rules';

const MESSAGES: Readonly<
  Record<SiteAnswer['status'], (host: string) => string>
> = {
  sending: (host) => `Sending ${host}…`,
  sent: (host) => `Sent ${host}. Thanks, we'll review it.`,
  'already-supported': (host) =>
    `${host} is already supported, so nothing was sent. Read a chapter there and it shows up in your library.`,
  failed: (host) => `Couldn't send ${host}. Check your connection and retry.`,
  dismissed: (host) => `Dismissed ${host}. It won't be listed again.`,
};

@Component({
  selector: 'app-unrecognized-sites',
  imports: [MatIconModule, MonogramComponent],
  templateUrl: './unrecognized-sites.component.html',
  styleUrl: './unrecognized-sites.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnrecognizedSitesComponent {
  readonly sites = input.required<readonly UnrecognizedSite[]>();
  readonly answer = input<SiteAnswer>();
  readonly sendRequested = output<UnrecognizedSite>();
  readonly dismissRequested = output<UnrecognizedSite>();
  private readonly heading =
    viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly isSending = computed(
    () => this.answer()?.status === 'sending',
  );
  protected readonly failedHost = computed(() => {
    const answer = this.answer();
    return answer?.status === 'failed' ? answer.host : undefined;
  });
  protected readonly message = computed(() => {
    const answer = this.answer();
    return answer ? MESSAGES[answer.status](answer.host) : '';
  });

  focus(): void {
    this.heading().nativeElement.focus();
  }

  protected send(site: UnrecognizedSite, click: MouseEvent): void {
    if (this.isAnswer(click)) {
      this.sendRequested.emit(site);
    }
  }

  protected dismiss(site: UnrecognizedSite, click: MouseEvent): void {
    if (this.isAnswer(click)) {
      this.dismissRequested.emit(site);
    }
  }

  private isAnswer({ detail: clicksInARow }: MouseEvent): boolean {
    return clicksInARow <= 1 && !this.isSending();
  }
}
