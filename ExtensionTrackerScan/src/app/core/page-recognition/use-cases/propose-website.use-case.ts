import { isVerifiedWebsite } from '../domain/verified-websites';
import { siteOf } from '../../shared-kernel/site';
import { TelemetryRecorderPort } from '../../diagnostics/ports/telemetry-recorder.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';
import { UnrecognizedSitesRepository } from '../ports/unrecognized-sites-repository.port';
import { WebsiteProposalPort } from '../ports/website-proposal.port';

export type WebsiteProposalOutcome = 'sent' | 'already-supported';

export class ProposeWebsiteUseCase {
  constructor(
    private readonly websiteProposal: WebsiteProposalPort,
    private readonly telemetry: TelemetryRecorderPort,
    private readonly unrecognizedSitesRepository: UnrecognizedSitesRepository,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(chapterUrl: string): Promise<WebsiteProposalOutcome> {
    const isSupported = isVerifiedWebsite(chapterUrl);
    if (!isSupported) {
      try {
        await this.websiteProposal.propose(chapterUrl);
      } catch (error) {
        this.telemetry.record({ kind: 'proposal-send-failed' });
        throw error;
      }
    }
    await this.transactions.perform(async () => {
      const sites = await this.unrecognizedSitesRepository.load();
      sites.answer(siteOf(chapterUrl) ?? chapterUrl);
      await this.unrecognizedSitesRepository.save(sites);
    });
    return isSupported ? 'already-supported' : 'sent';
  }
}
