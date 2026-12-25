import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { TrackingConsentComponent } from './tracking-consent.component';

describe('TrackingConsentComponent', () => {
  it.each([
    'It reads your browser history and the pages you open. First all the history Chrome has kept, then new visits at least once an hour.',
    'it reads the title, the address and part of the text, links and images, to recognize chapters',
    'It contacts the reading sites and their image hosts, with your cookies for them, to find covers and to check for new chapters of the series you follow.',
    'Your library stays in this browser. Nothing goes to AniList or MyAnimeList unless you connect an account in About.',
    "the developer and Claude, the AI assistant they use, read the full address and title of pages of supported sites that Scan Tracker can't read, plus daily counts per site and errors.",
    'Nothing is read or sent until you agree. You can stop any time in About.',
  ])('should disclose "%s"', async (disclosed) => {
    const { container } = await renderConsent();

    expect(container).toHaveTextContent(disclosed);
  });

  it('should move the focus to its title when it opens', async () => {
    await renderConsent();

    expect(
      screen.getByRole('heading', {
        name: 'Let Scan Tracker track your reading?',
      }),
    ).toHaveFocus();
  });

  it.each([true, false])(
    'should start its diagnostics switch from the stored setting when it is %s',
    async (sendsParseReports) => {
      await renderConsent({}, sendsParseReports);

      expect(diagnosticsSwitch()).toHaveAttribute(
        'aria-checked',
        `${sendsParseReports}`,
      );
    },
  );

  it('should agree with the diagnostics shown when the reader agrees', async () => {
    const agreed = jest.fn();
    await renderConsent({ agreed });

    await userEvent.click(
      screen.getByRole('button', { name: 'Agree and start tracking' }),
    );

    expect(agreed).toHaveBeenCalledWith({ sendsParseReports: true });
  });

  it('should agree without diagnostics when the reader turns their switch off first', async () => {
    const agreed = jest.fn();
    await renderConsent({ agreed });

    await userEvent.click(diagnosticsSwitch());
    expect(agreed).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Agree and start tracking' }),
    );

    expect(agreed).toHaveBeenCalledWith({ sendsParseReports: false });
  });

  it('should decline without agreeing when the reader clicks Not now', async () => {
    const agreed = jest.fn();
    const declined = jest.fn();
    await renderConsent({ agreed, declined });

    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));

    expect(declined).toHaveBeenCalled();
    expect(agreed).not.toHaveBeenCalled();
  });

  it('should link the privacy policy', async () => {
    await renderConsent();

    expect(
      screen.getByRole('link', { name: 'Privacy policy' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/JohanSouplis/WebtoonTrackerReader/blob/main/PRIVACY.md',
    );
  });
});

const diagnosticsSwitch = () =>
  screen.getByRole('switch', { name: 'Send diagnostics to the developer' });

const renderConsent = (
  outputs: Record<string, jest.Mock> = {},
  sendsParseReports = true,
) =>
  render(TrackingConsentComponent, {
    inputs: { reportSettings: { sendsParseReports } },
    on: outputs,
  });
