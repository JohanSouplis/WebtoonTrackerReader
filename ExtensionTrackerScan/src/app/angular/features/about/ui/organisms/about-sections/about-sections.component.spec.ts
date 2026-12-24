import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { AboutSectionsComponent } from './about-sections.component';

describe('AboutSectionsComponent', () => {
  it('should explain that the history and the opened pages are read', async () => {
    await renderSections();

    expect(
      screen.getByRole('region', { name: 'What gets tracked' }),
    ).toHaveTextContent(
      'While tracking is on, it reads your browser history at least once an hour, and the title, the address and part of the text, links and images of the pages you open.',
    );
  });

  it('should say which page details and diagnostics are sent to the developer', async () => {
    await renderSections();

    const privacy = screen.getByRole('region', { name: 'Privacy' });
    expect(privacy).toHaveTextContent(
      "the full address and title of a page of a supported site it can't read, so the site can be fixed",
    );
    expect(privacy).toHaveTextContent(
      'its type and a short code, never its text',
    );
    expect(privacy).toHaveTextContent(
      'Counts and errors carry no page address, no series title',
    );
    expect(privacy).toHaveTextContent(
      'The address you send in Request a site goes to the developer too',
    );
    expect(privacy).toHaveTextContent(
      'These messages pass through a relay hosted by Vercel, which sees your IP address as any site does, and are kept in a private GitHub repository. The developer reads them with Claude, an AI assistant made by Anthropic.',
    );
  });

  it('should say that the library leaves the browser only for a connected reading list', async () => {
    await renderSections();

    expect(screen.getByRole('region', { name: 'Privacy' })).toHaveTextContent(
      'Your library stays in this browser. If you connect AniList or MyAnimeList, the titles and the chapters you read go to that service too.',
    );
  });

  it('should say that the reading sites are contacted with the cookies of the reader', async () => {
    await renderSections();

    expect(screen.getByRole('region', { name: 'Privacy' })).toHaveTextContent(
      'Scan Tracker loads pages and images from the reading sites and their image hosts, with your cookies for them.',
    );
  });

  it.each([
    { isTracking: true, status: 'on', action: 'Stop tracking' },
    { isTracking: false, status: 'off', action: 'Turn on tracking' },
  ])(
    'should offer $action when the tracking is $status',
    async ({ isTracking, status, action }) => {
      const trackingToggled = jest.fn();
      await renderSections({ trackingToggled }, { isTracking });

      expect(screen.getByRole('region', { name: 'Privacy' })).toHaveTextContent(
        `Tracking is ${status}.`,
      );
      await userEvent.click(screen.getByRole('button', { name: action }));

      expect(trackingToggled).toHaveBeenCalledWith(!isTracking);
    },
  );

  it('should link the privacy policy', async () => {
    await renderSections();

    expect(
      screen.getByRole('link', { name: 'Privacy policy' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/JohanSouplis/WebtoonTrackerReader/blob/main/PRIVACY.md',
    );
  });

  it('should ask to stop the parse reports when their switch is turned off', async () => {
    const parseReportsToggled = jest.fn();
    await renderSections({ parseReportsToggled });

    await userEvent.click(
      screen.getByRole('switch', { name: 'Send diagnostics to the developer' }),
    );

    expect(parseReportsToggled).toHaveBeenCalledWith(false);
  });

  it('should link the GitHub issues for contact', async () => {
    await renderSections();

    expect(
      screen.getByRole('link', {
        name: 'Report a problem or ask a question on GitHub',
      }),
    ).toHaveAttribute(
      'href',
      'https://github.com/JohanSouplis/WebtoonTrackerReader/issues',
    );
  });

  it('should ask for the reviews when Rate the extension is clicked', async () => {
    const rateRequested = jest.fn();
    await renderSections({ rateRequested });

    await userEvent.click(
      screen.getByRole('button', { name: 'Rate the extension' }),
    );

    expect(rateRequested).toHaveBeenCalled();
  });

  it('should list the ignored sites and ask to stop ignoring the one whose button is clicked', async () => {
    const stopIgnoringRequested = jest.fn();
    await renderSections(
      { stopIgnoringRequested },
      { ignoredSites: ['mangathrill.com', 'spoilers.example'] },
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Stop ignoring spoilers.example' }),
    );

    expect(
      within(screen.getByRole('list', { name: 'Sites you ignore' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent?.replace('Stop ignoring', '').trim()),
    ).toEqual(['mangathrill.com', 'spoilers.example']);
    expect(stopIgnoringRequested).toHaveBeenCalledWith('spoilers.example');
  });

  it('should not mention ignored sites when the reader ignores none', async () => {
    await renderSections();

    expect(
      screen.queryByRole('heading', { name: 'Sites you ignore' }),
    ).not.toBeInTheDocument();
  });

  it('should show the version of the extension', async () => {
    await renderSections();

    expect(
      screen.getByText('Scan Tracker · version 1.2.1'),
    ).toBeInTheDocument();
  });
});

const renderSections = (
  outputs: Record<string, jest.Mock> = {},
  inputs: { ignoredSites?: readonly string[]; isTracking?: boolean } = {},
) =>
  render(AboutSectionsComponent, {
    inputs: {
      version: '1.2.1',
      isTracking: true,
      sendsParseReports: true,
      ignoredSites: [],
      ...inputs,
    },
    on: outputs,
  });
