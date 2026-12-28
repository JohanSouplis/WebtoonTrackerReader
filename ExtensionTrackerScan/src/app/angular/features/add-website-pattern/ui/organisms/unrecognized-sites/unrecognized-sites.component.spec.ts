import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { UnrecognizedSite } from '../../../../../../core/page-recognition/domain/unrecognized-sites';
import { SiteAnswer } from '../../../service/site-request.rules';
import { UnrecognizedSitesComponent } from './unrecognized-sites.component';

describe('UnrecognizedSitesComponent', () => {
  it('should show each site with the whole address that would be sent', async () => {
    await renderSites();

    const sites = within(
      screen.getByRole('list', { name: 'Sites to send' }),
    ).getAllByRole('listitem');

    expect(sites).toHaveLength(2);
    expect(sites[0]).toHaveTextContent(EXAMPLE.host);
    expect(within(sites[0]).getByText(EXAMPLE.chapterUrl)).toBeVisible();
    expect(within(sites[1]).getByText(OTHER.chapterUrl)).toBeVisible();
  });

  it('should say that nothing is sent before Send is pressed and who receives the address', async () => {
    await renderSites();

    const section = screen.getByRole('region', {
      name: "Sites Scan Tracker couldn't read",
    });
    expect(section).toHaveTextContent('Nothing is sent until you press Send.');
    expect(section).toHaveTextContent('goes to the developer');
  });

  it.each([
    ['sendRequested', 'Send other-scans.com'],
    ['dismissRequested', 'Dismiss other-scans.com'],
  ])(
    'should emit %s with the site of the button when "%s" is pressed',
    async (output, button) => {
      const emitted = jest.fn();
      await renderSites({ outputs: { [output]: emitted } });

      await userEvent.click(screen.getByRole('button', { name: button }));

      expect(emitted.mock.calls).toEqual([[OTHER]]);
    },
  );

  it('should answer a single site when its button is double clicked, because the next site takes its place', async () => {
    const sendRequested = jest.fn();
    await renderSites({ outputs: { sendRequested } });

    await userEvent.dblClick(
      screen.getByRole('button', { name: 'Send example-scans.com' }),
    );

    expect(sendRequested.mock.calls).toEqual([[EXAMPLE]]);
  });

  it('should send and dismiss nothing more while a site is on its way, and keep the focus on its button', async () => {
    const sendRequested = jest.fn();
    const dismissRequested = jest.fn();
    await renderSites({
      answer: { host: EXAMPLE.host, status: 'sending' },
      outputs: { sendRequested, dismissRequested },
    });

    const buttons = screen.getAllByRole('button');
    for (const button of buttons) {
      await userEvent.click(button);
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute('aria-disabled', 'true');
    }

    expect(buttons).toHaveLength(4);
    expect(sendRequested).not.toHaveBeenCalled();
    expect(dismissRequested).not.toHaveBeenCalled();
  });

  it.each`
    status                 | message
    ${'sending'}           | ${'Sending example-scans.com…'}
    ${'sent'}              | ${"Sent example-scans.com. Thanks, we'll review it."}
    ${'already-supported'} | ${'example-scans.com is already supported, so nothing was sent. Read a chapter there and it shows up in your library.'}
    ${'failed'}            | ${"Couldn't send example-scans.com. Check your connection and retry."}
    ${'dismissed'}         | ${"Dismissed example-scans.com. It won't be listed again."}
  `('should say "$message" when the site is $status', async (row) => {
    await renderSites({ answer: { host: EXAMPLE.host, status: row.status } });

    expect(screen.getByRole('status')).toHaveTextContent(row.message);
  });

  it('should offer to retry only the site that could not be sent', async () => {
    await renderSites({ answer: { host: EXAMPLE.host, status: 'failed' } });

    expect(
      screen.getByRole('button', { name: 'Retry example-scans.com' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Send other-scans.com' }),
    ).toBeInTheDocument();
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

const renderSites = ({
  answer,
  outputs = {},
}: {
  answer?: SiteAnswer;
  outputs?: Record<string, jest.Mock>;
} = {}) =>
  render(UnrecognizedSitesComponent, {
    inputs: { sites: [EXAMPLE, OTHER], answer },
    on: outputs,
  });
