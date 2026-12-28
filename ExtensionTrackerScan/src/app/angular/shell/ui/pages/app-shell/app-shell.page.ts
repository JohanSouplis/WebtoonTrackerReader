import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  OnInit,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ReportSettings } from '../../../../../core/consent/domain/report-settings';
import { ConsentChoice } from '../../../../../core/consent/domain/tracking-consent';
import { DeclineTrackingConsentUseCase } from '../../../../../core/consent/use-cases/decline-tracking-consent.use-case';
import { GrantTrackingConsentUseCase } from '../../../../../core/consent/use-cases/grant-tracking-consent.use-case';
import {
  REPORT_SETTINGS_REPOSITORY,
  TRACKING_CONSENT_REPOSITORY,
  UNRECOGNIZED_SITES_REPOSITORY,
} from '../../../../injection-tokens';
import { TrackingConsentStore } from '../../../../shared/ui/tracking-consent/tracking-consent.store';
import { UnrecognizedSitesStore } from '../../../../shared/ui/unrecognized-sites/unrecognized-sites.store';
import { NavBarComponent } from '../../organisms/nav-bar/nav-bar.component';
import { TrackingConsentComponent } from '../../organisms/tracking-consent/tracking-consent.component';
import { TrackingNoticeComponent } from '../../organisms/tracking-notice/tracking-notice.component';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    NavBarComponent,
    TrackingConsentComponent,
    TrackingNoticeComponent,
  ],
  templateUrl: './app-shell.page.html',
  styleUrl: './app-shell.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellPage implements OnInit {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly trackingConsent = inject(TRACKING_CONSENT_REPOSITORY);
  private readonly reportSettings = inject(REPORT_SETTINGS_REPOSITORY);
  private readonly unrecognizedSites = inject(UNRECOGNIZED_SITES_REPOSITORY);
  private readonly grantTrackingConsent = inject(GrantTrackingConsentUseCase);
  private readonly declineTrackingConsent = inject(
    DeclineTrackingConsentUseCase,
  );
  protected readonly consentStore = inject(TrackingConsentStore);
  protected readonly sitesStore = inject(UnrecognizedSitesStore);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly selectedPath = computed(
    () =>
      this.router.parseUrl(this.url()).root.children['primary']?.toString() ??
      '',
  );

  ngOnInit(): void {
    this.trackingConsent.onChange(() => void this.loadConsent());
    void this.loadConsent();
    this.unrecognizedSites
      .load()
      .then((sites) => this.sitesStore.show(sites.snapshot().waiting))
      .catch((error: unknown) =>
        console.error('Error retrieving the unrecognized sites:', error),
      );
  }

  protected async loadConsent(): Promise<void> {
    try {
      const consent = await this.trackingConsent.load();
      if (consent === 'not-asked') {
        await this.askForConsent();
      } else {
        this.consentStore.showAnswer(consent);
      }
    } catch (error: unknown) {
      console.error('Error retrieving the tracking consent:', error);
      this.consentStore.showFailure();
    }
  }

  protected async agree(settings: ReportSettings): Promise<void> {
    this.showAnswer(await this.grantTrackingConsent.execute(settings));
  }

  protected async decline(): Promise<void> {
    this.showAnswer(await this.declineTrackingConsent.execute());
  }

  protected async askForConsent(): Promise<void> {
    this.consentStore.ask(await this.reportSettings.load());
  }

  protected skipToContent(): void {
    const main = this.main().nativeElement;
    (main.querySelector<HTMLElement>('[data-skip-target]') ?? main).focus();
  }

  protected select(path: string): void {
    void this.router.navigate([path]);
  }

  private showAnswer(choice: ConsentChoice): void {
    this.consentStore.showAnswer(choice);
    afterNextRender(() => this.main().nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
