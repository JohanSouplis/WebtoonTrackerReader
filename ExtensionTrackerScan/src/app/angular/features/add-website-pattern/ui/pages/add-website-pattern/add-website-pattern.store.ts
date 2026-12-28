import { Injectable, signal } from '@angular/core';
import { WebsiteProposalOutcome } from '../../../../../../core/page-recognition/use-cases/propose-website.use-case';
import {
  ProposalStatus,
  SiteAnswer,
} from '../../../service/site-request.rules';

@Injectable()
export class AddWebsitePatternStore {
  private readonly status = signal<ProposalStatus>('idle');
  readonly proposalStatus = this.status.asReadonly();
  private readonly shownSiteAnswer = signal<SiteAnswer | undefined>(undefined);
  readonly siteAnswer = this.shownSiteAnswer.asReadonly();

  startSending(): void {
    this.status.set('sending');
  }

  showOutcome(outcome: WebsiteProposalOutcome): void {
    this.status.set(outcome);
  }

  showFailure(): void {
    this.status.set('failed');
  }

  showSiteAnswer(answer: SiteAnswer): void {
    this.shownSiteAnswer.set(answer);
  }

  edit(): void {
    this.status.update((status) => (status === 'sending' ? status : 'idle'));
  }
}
