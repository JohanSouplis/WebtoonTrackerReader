import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  OnInit,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
} from '@angular/forms';
import { UnrecognizedSite } from '../../../../../../core/page-recognition/domain/unrecognized-sites';
import { VERIFIED_WEBSITES } from '../../../../../../core/page-recognition/domain/verified-websites';
import { DismissUnrecognizedSiteUseCase } from '../../../../../../core/page-recognition/use-cases/dismiss-unrecognized-site.use-case';
import { ProposeWebsiteUseCase } from '../../../../../../core/page-recognition/use-cases/propose-website.use-case';
import { UNRECOGNIZED_SITES_REPOSITORY } from '../../../../../injection-tokens';
import { UnrecognizedSitesStore } from '../../../../../shared/ui/unrecognized-sites/unrecognized-sites.store';
import { isChapterUrl, SiteAnswer } from '../../../service/site-request.rules';
import { UnrecognizedSitesComponent } from '../../organisms/unrecognized-sites/unrecognized-sites.component';
import { VerifiedWebsitesComponent } from '../../organisms/verified-websites/verified-websites.component';
import { WebsiteProposalFormComponent } from '../../organisms/website-proposal-form/website-proposal-form.component';
import { WebsiteProposalForm } from '../../organisms/website-proposal-form/website-proposal-form.types';
import { AddWebsitePatternStore } from './add-website-pattern.store';

const chapterUrl = (
  control: AbstractControl<string>,
): ValidationErrors | null =>
  isChapterUrl(control.value) ? null : { chapterUrl: true };

@Component({
  selector: 'app-add-website-pattern',
  imports: [
    UnrecognizedSitesComponent,
    WebsiteProposalFormComponent,
    VerifiedWebsitesComponent,
  ],
  templateUrl: './add-website-pattern.page.html',
  styleUrl: './add-website-pattern.page.css',
  providers: [AddWebsitePatternStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddWebsitePatternPage implements OnInit {
  private readonly injector = inject(Injector);
  private readonly unrecognizedSitesRepository = inject(
    UNRECOGNIZED_SITES_REPOSITORY,
  );
  private readonly dismissUnrecognizedSite = inject(
    DismissUnrecognizedSiteUseCase,
  );
  private readonly proposeWebsite = inject(ProposeWebsiteUseCase);
  private readonly unrecognizedSites = viewChild(UnrecognizedSitesComponent);
  private readonly proposalForm = viewChild.required(
    WebsiteProposalFormComponent,
  );
  protected readonly store = inject(AddWebsitePatternStore);
  protected readonly sitesStore = inject(UnrecognizedSitesStore);
  protected readonly verifiedWebsites = VERIFIED_WEBSITES.map(
    ({ host }) => host,
  );
  protected readonly form: WebsiteProposalForm = new FormGroup({
    website: new FormControl('', {
      nonNullable: true,
      validators: chapterUrl,
    }),
  });

  ngOnInit(): void {
    void this.showSites();
  }

  protected async sendSite({
    host,
    chapterUrl,
  }: UnrecognizedSite): Promise<void> {
    this.store.showSiteAnswer({ host, status: 'sending' });
    try {
      const status = await this.proposeWebsite.execute(chapterUrl);
      await this.showAnswered({ host, status });
    } catch (error: unknown) {
      console.error('Error sending the unrecognized site:', error);
      this.store.showSiteAnswer({ host, status: 'failed' });
    }
  }

  protected async dismissSite({ host }: UnrecognizedSite): Promise<void> {
    await this.dismissUnrecognizedSite.execute(host);
    await this.showAnswered({ host, status: 'dismissed' });
  }

  protected async propose(url: string): Promise<void> {
    this.store.startSending();
    try {
      const outcome = await this.proposeWebsite.execute(url);
      this.store.showOutcome(outcome);
      if (outcome === 'sent') {
        this.form.reset();
      }
    } catch (error: unknown) {
      console.error('Error sending the site request:', error);
      this.store.showFailure();
    }
    await this.showSites();
  }

  protected requestSite(query: string): void {
    if (isChapterUrl(query)) {
      this.form.setValue({ website: query.trim() });
    }
    this.store.edit();
    this.proposalForm().focus();
  }

  private async showAnswered(answer: SiteAnswer): Promise<void> {
    await this.showSites();
    this.store.showSiteAnswer(answer);
    afterNextRender(() => this.unrecognizedSites()?.focus(), {
      injector: this.injector,
    });
  }

  private async showSites(): Promise<void> {
    try {
      const sites = await this.unrecognizedSitesRepository.load();
      this.sitesStore.show(sites.snapshot().waiting);
    } catch (error: unknown) {
      console.error('Error retrieving the unrecognized sites:', error);
    }
  }
}
