import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { InMemoryWebsiteProposal } from '../gateways/in-memory/in-memory-website-proposal.gateway';
import { WebsiteProposalPort } from '../ports/website-proposal.port';
import { ProposeWebsiteUseCase } from './propose-website.use-case';

describe('ProposeWebsiteUseCase', () => {
  it('should send the chapter page of a site that is not verified yet', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    const { proposeWebsite, telemetry } = setUp(websiteProposal);

    const outcome = await proposeWebsite.execute(EXAMPLE.chapterUrl);

    expect(outcome).toBe('sent');
    expect(websiteProposal.proposedWebsites).toEqual([EXAMPLE.chapterUrl]);
    expect(telemetry.recordedEvents).toEqual([]);
  });

  it('should send nothing and say the site is supported when it is already verified', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    const { proposeWebsite } = setUp(websiteProposal);

    const outcome = await proposeWebsite.execute(VERIFIED.chapterUrl);

    expect(outcome).toBe('already-supported');
    expect(websiteProposal.proposedWebsites).toEqual([]);
  });

  it('should fail, count the failure and keep offering the site when the proposal cannot be sent', async () => {
    const { proposeWebsite, telemetry, unrecognizedSites } = setUp({
      propose: () => Promise.reject(new Error('offline')),
    });

    await expect(proposeWebsite.execute(EXAMPLE.chapterUrl)).rejects.toThrow(
      'offline',
    );
    expect(telemetry.recordedEvents).toEqual([
      { kind: 'proposal-send-failed' },
    ]);
    expect(await unrecognizedSites()).toEqual({
      waiting: [EXAMPLE, VERIFIED],
      answeredHosts: [],
    });
  });

  it('should stop offering the site for good when it is sent', async () => {
    const { proposeWebsite, unrecognizedSites } = setUp(
      new InMemoryWebsiteProposal(),
    );

    await proposeWebsite.execute(EXAMPLE.chapterUrl);

    expect(await unrecognizedSites()).toEqual({
      waiting: [VERIFIED],
      answeredHosts: [EXAMPLE.host],
    });
  });

  it('should stop offering the site for good when it turns out to be supported', async () => {
    const { proposeWebsite, unrecognizedSites } = setUp(
      new InMemoryWebsiteProposal(),
    );

    await proposeWebsite.execute(VERIFIED.chapterUrl);

    expect(await unrecognizedSites()).toEqual({
      waiting: [EXAMPLE],
      answeredHosts: [VERIFIED.host],
    });
  });

  it('should keep a site noticed while the proposal is on its way', async () => {
    const { proposeWebsite, unrecognizedSites, unrecognizedSitesRepository } =
      setUp({
        propose: async () => {
          const sites = await unrecognizedSitesRepository.load();
          sites.notice('https://new-scans.com/chapter-1');
          await unrecognizedSitesRepository.save(sites);
        },
      });

    await proposeWebsite.execute(EXAMPLE.chapterUrl);

    expect((await unrecognizedSites()).waiting.map(({ host }) => host)).toEqual(
      ['new-scans.com', VERIFIED.host],
    );
  });
});

const EXAMPLE = {
  host: 'example-scans.com',
  chapterUrl: 'https://www.example-scans.com/series/solo/chapter-12',
};

const VERIFIED = {
  host: 'asurascans.com',
  chapterUrl: 'https://www.asurascans.com/series/solo/chapter-12',
};

const setUp = (websiteProposal: WebsiteProposalPort) => {
  const telemetry = new InMemoryTelemetryRecorder();
  const unrecognizedSitesRepository = new InMemoryUnrecognizedSitesRepository({
    waiting: [EXAMPLE, VERIFIED],
    answeredHosts: [],
  });
  return {
    telemetry,
    unrecognizedSitesRepository,
    unrecognizedSites: async () =>
      (await unrecognizedSitesRepository.load()).snapshot(),
    proposeWebsite: new ProposeWebsiteUseCase(
      websiteProposal,
      telemetry,
      unrecognizedSitesRepository,
      new InMemoryTransactionPerformer(),
    ),
  };
};
