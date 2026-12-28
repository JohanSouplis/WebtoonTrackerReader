import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { InMemoryTransactionPerformer } from '../../../../../../core/platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryTelemetryRecorder } from '../../../../../../core/diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { UnrecognizedSite } from '../../../../../../core/page-recognition/domain/unrecognized-sites';
import { InMemoryUnrecognizedSitesRepository } from '../../../../../../core/page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { InMemoryWebsiteProposal } from '../../../../../../core/page-recognition/gateways/in-memory/in-memory-website-proposal.gateway';
import { WebsiteProposalPort } from '../../../../../../core/page-recognition/ports/website-proposal.port';
import { DismissUnrecognizedSiteUseCase } from '../../../../../../core/page-recognition/use-cases/dismiss-unrecognized-site.use-case';
import { ProposeWebsiteUseCase } from '../../../../../../core/page-recognition/use-cases/propose-website.use-case';
import { UNRECOGNIZED_SITES_REPOSITORY } from '../../../../../injection-tokens';
import { AddWebsitePatternPage } from './add-website-pattern.page';

describe('AddWebsitePatternPage', () => {
  it('should send the chapter page and thank the reader once it is sent', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    await renderPage(websiteProposal);

    await userEvent.type(field(), 'https://example-scans.com/chapter-1');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(
      await screen.findByText("Thanks, we'll review it."),
    ).toBeInTheDocument();
    expect(websiteProposal.proposedWebsites).toEqual([
      'https://example-scans.com/chapter-1',
    ]);
    expect(field()).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Sent' })).toBeDisabled();
  });

  it('should say the site is already supported instead of sending it', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    await renderPage(websiteProposal);

    await userEvent.type(field(), 'https://asurascans.com/chapter-1');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(
      await screen.findByText(/^\s*Already supported\./),
    ).toBeInTheDocument();
    expect(websiteProposal.proposedWebsites).toEqual([]);
  });

  it('should keep the address and offer to retry when the request cannot be sent', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderPage({ propose: () => Promise.reject(new Error('offline')) });

    await userEvent.type(field(), 'https://example-scans.com/chapter-1');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(await screen.findByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't send.");
    expect(field()).toHaveValue('https://example-scans.com/chapter-1');
  });

  it('should fill the request with a pasted address the verified list does not know', async () => {
    await renderPage(new InMemoryWebsiteProposal());

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Filter by website or address' }),
      'https://unknown-scans.net/manga/chapter-3',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Request this site' }),
    );

    expect(field()).toHaveValue('https://unknown-scans.net/manga/chapter-3');
    expect(field()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled();
  });

  it('should show no list of sites when Scan Tracker read every one', async () => {
    await renderPage(new InMemoryWebsiteProposal());

    expect(
      await screen.findByRole('heading', { name: 'Request a site' }),
    ).toBeInTheDocument();
    expect(querySites()).not.toBeInTheDocument();
  });

  it('should send the address shown for the site and nothing else, then list the others', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    await renderPage(websiteProposal, [EXAMPLE, OTHER]);
    const send = await screen.findByRole('button', {
      name: 'Send example-scans.com',
    });
    expect(websiteProposal.proposedWebsites).toEqual([]);

    await userEvent.click(send);

    await waitFor(() => expect(shownHosts()).toEqual([OTHER.host]));
    expect(websiteProposal.proposedWebsites).toEqual([EXAMPLE.chapterUrl]);
    expect(sites()).toHaveTextContent(
      "Sent example-scans.com. Thanks, we'll review it.",
    );
    await waitFor(() => expect(sitesHeading()).toHaveFocus());
  });

  it('should send nothing when the site is dismissed, and still say so once no site is left', async () => {
    const websiteProposal = new InMemoryWebsiteProposal();
    await renderPage(websiteProposal, [EXAMPLE]);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Dismiss example-scans.com' }),
    );

    await waitFor(() =>
      expect(sites()).toHaveTextContent('Dismissed example-scans.com.'),
    );
    expect(screen.queryByRole('list', { name: 'Sites to send' })).toBeNull();
    expect(websiteProposal.proposedWebsites).toEqual([]);
    await waitFor(() => expect(sitesHeading()).toHaveFocus());
  });

  it('should keep the site and the focus on its button when it cannot be sent', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderPage({ propose: () => Promise.reject(new Error('offline')) }, [
      EXAMPLE,
    ]);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Send example-scans.com' }),
    );

    const retry = await screen.findByRole('button', {
      name: 'Retry example-scans.com',
    });
    expect(retry).toHaveFocus();
    expect(sites()).toHaveTextContent("Couldn't send example-scans.com.");
    expect(sites()).toHaveTextContent(EXAMPLE.chapterUrl);
  });

  it('should take the site off the list when the reader requests it through the form', async () => {
    await renderPage(new InMemoryWebsiteProposal(), [EXAMPLE, OTHER]);
    await screen.findByRole('button', { name: 'Send example-scans.com' });

    await userEvent.type(field(), 'https://example-scans.com/chapter-1');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => expect(shownHosts()).toEqual([OTHER.host]));
  });
});

const EXAMPLE: UnrecognizedSite = {
  host: 'example-scans.com',
  chapterUrl: 'https://www.example-scans.com/series/solo/chapter-12?lang=en',
};

const OTHER: UnrecognizedSite = {
  host: 'other-scans.com',
  chapterUrl: 'https://other-scans.com/chapter-1',
};

const querySites = (): HTMLElement | null =>
  screen.queryByRole('region', { name: "Sites Scan Tracker couldn't read" });

const sites = (): HTMLElement =>
  screen.getByRole('region', { name: "Sites Scan Tracker couldn't read" });

const sitesHeading = (): HTMLElement => within(sites()).getByRole('heading');

const shownHosts = (): string[] =>
  within(sites())
    .getAllByRole('button', { name: /^Dismiss/ })
    .map((button) => button.getAttribute('aria-label')?.split(' ')[1] ?? '');

const field = (): HTMLElement =>
  screen.getByRole('textbox', { name: 'Chapter page URL' });

const renderPage = (
  websiteProposal: WebsiteProposalPort,
  waiting: readonly UnrecognizedSite[] = [],
) => {
  const unrecognizedSitesRepository = new InMemoryUnrecognizedSitesRepository({
    waiting,
    answeredHosts: [],
  });
  const transactions = new InMemoryTransactionPerformer();
  return render(AddWebsitePatternPage, {
    providers: [
      provideNoopAnimations(),
      {
        provide: UNRECOGNIZED_SITES_REPOSITORY,
        useValue: unrecognizedSitesRepository,
      },
      {
        provide: DismissUnrecognizedSiteUseCase,
        useValue: new DismissUnrecognizedSiteUseCase(
          unrecognizedSitesRepository,
          transactions,
        ),
      },
      {
        provide: ProposeWebsiteUseCase,
        useValue: new ProposeWebsiteUseCase(
          websiteProposal,
          new InMemoryTelemetryRecorder(),
          unrecognizedSitesRepository,
          transactions,
        ),
      },
    ],
  });
};
