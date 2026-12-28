import { Component } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { FixedClock } from '../../../../../core/platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryReportSettingsRepository } from '../../../../../core/consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryTrackingConsentRepository } from '../../../../../core/consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../../../../../core/page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { DeclineTrackingConsentUseCase } from '../../../../../core/consent/use-cases/decline-tracking-consent.use-case';
import { GrantTrackingConsentUseCase } from '../../../../../core/consent/use-cases/grant-tracking-consent.use-case';
import {
  REPORT_SETTINGS_REPOSITORY,
  TRACKING_CONSENT_REPOSITORY,
  UNRECOGNIZED_SITES_REPOSITORY,
} from '../../../../injection-tokens';
import { AppShellPage } from './app-shell.page';

@Component({
  template:
    '<h1>Library page</h1><ul aria-label="Library" tabindex="-1" data-skip-target></ul>',
})
class LibraryStubPage {}

@Component({ template: '<h1>Add website page</h1>' })
class AddWebsiteStubPage {}

@Component({ template: '<h1>About page</h1>' })
class AboutStubPage {}

describe('AppShellPage', () => {
  it('should mark Request a site as the current page when the popup opens on its route', async () => {
    await renderShell('add_website_pattern');

    expect(
      await screen.findByRole('heading', { name: 'Add website page' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Request a site' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('should tell on Request a site that a site waits for the reader', async () => {
    await renderShell('', {
      unrecognizedSites: new InMemoryUnrecognizedSitesRepository({
        waiting: [
          {
            host: 'example-scans.com',
            chapterUrl: 'https://example-scans.com/chapter-1',
          },
        ],
        answeredHosts: [],
      }),
    });

    expect(
      await screen.findByRole('button', {
        name: 'Request a site (1 site to send)',
      }),
    ).toBeInTheDocument();
  });

  it('should show the library and mark it current when Library is clicked', async () => {
    await renderShell('add_website_pattern');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Library' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Library page' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Library' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('should move the focus to the library list when Skip to content is pressed', async () => {
    await renderShell('');
    await screen.findByRole('heading', { name: 'Library page' });

    await userEvent.tab();
    expect(
      screen.getByRole('button', { name: 'Skip to content' }),
    ).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('list', { name: 'Library' })).toHaveFocus();
  });

  it('should show the about page and mark it current when About is clicked', async () => {
    await renderShell('');

    await userEvent.click(await screen.findByRole('button', { name: 'About' }));

    expect(
      await screen.findByRole('heading', { name: 'About page' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('should show nothing while the consent loads', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository();
    trackingConsent.load = () => new Promise(() => undefined);
    const { container } = await renderShell('', { trackingConsent });

    expect(container).toBeEmptyDOMElement();
  });

  it('should show only the consent screen when the reader was not asked yet', async () => {
    await renderShell('', {
      trackingConsent: new InMemoryTrackingConsentRepository('not-asked'),
    });

    expect(await findConsentScreen()).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Library page' }),
    ).not.toBeInTheDocument();
  });

  it('should show neither a page nor the consent screen until a retry works when the consent cannot be loaded', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('declined');
    const load = trackingConsent.load.bind(trackingConsent);
    trackingConsent.load = () => Promise.reject(new Error('storage lost'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await renderShell('', { trackingConsent });

    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Library page' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Agree and start tracking' }),
    ).not.toBeInTheDocument();

    trackingConsent.load = load;
    await userEvent.click(retry);

    expect(
      await screen.findByRole('heading', { name: 'Library page' }),
    ).toBeInTheDocument();
  });

  it('should open the asked page with the diagnostics choice saved when the reader agrees', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('not-asked');
    const reportSettings = new InMemoryReportSettingsRepository();
    await renderShell('about', { trackingConsent, reportSettings });

    await userEvent.click(
      await screen.findByRole('switch', {
        name: 'Send diagnostics to the developer',
      }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Agree and start tracking' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'About page' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    expect(
      screen.queryByRole('region', { name: 'Tracking is off.' }),
    ).not.toBeInTheDocument();
    expect(await trackingConsent.load()).toBe('granted');
    expect(await reportSettings.load()).toEqual({ sendsParseReports: false });
  });

  it('should open the library and say that the tracking is off when the reader clicks Not now', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('not-asked');
    const reportSettings = new InMemoryReportSettingsRepository();
    await renderShell('', { trackingConsent, reportSettings });

    await userEvent.click(
      await screen.findByRole('switch', {
        name: 'Send diagnostics to the developer',
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));

    expect(
      await screen.findByRole('heading', { name: 'Library page' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Tracking is off.' }),
    ).toBeInTheDocument();
    expect(await trackingConsent.load()).toBe('declined');
    expect(await reportSettings.load()).toEqual({ sendsParseReports: true });
  });

  it('should bring back the consent screen without granting anything when the reader turns the tracking on', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('declined');
    await renderShell('', {
      trackingConsent,
      reportSettings: new InMemoryReportSettingsRepository({
        sendsParseReports: false,
      }),
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'Turn on tracking' }),
    );

    expect(await findConsentScreen()).toBeInTheDocument();
    expect(
      screen.getByRole('switch', {
        name: 'Send diagnostics to the developer',
        checked: false,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(await trackingConsent.load()).toBe('declined');
  });

  it('should follow the answer when the reader gives it in another window', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('not-asked');
    await renderShell('', { trackingConsent });
    await findConsentScreen();

    await new DeclineTrackingConsentUseCase(
      trackingConsent,
      new FixedClock(),
    ).execute();

    expect(
      await screen.findByRole('region', { name: 'Tracking is off.' }),
    ).toBeInTheDocument();
  });
});

const findConsentScreen = () =>
  screen.findByRole('heading', {
    name: 'Let Scan Tracker track your reading?',
  });

const renderShell = async (
  initialRoute: string,
  {
    trackingConsent = new InMemoryTrackingConsentRepository('granted'),
    reportSettings = new InMemoryReportSettingsRepository(),
    unrecognizedSites = new InMemoryUnrecognizedSitesRepository(),
  }: {
    trackingConsent?: InMemoryTrackingConsentRepository;
    reportSettings?: InMemoryReportSettingsRepository;
    unrecognizedSites?: InMemoryUnrecognizedSitesRepository;
  } = {},
) => {
  const clock = new FixedClock();
  const shell = await render(AppShellPage, {
    routes: [
      { path: '', component: LibraryStubPage },
      { path: 'add_website_pattern', component: AddWebsiteStubPage },
      { path: 'about', component: AboutStubPage },
    ],
    initialRoute,
    providers: [
      { provide: TRACKING_CONSENT_REPOSITORY, useValue: trackingConsent },
      { provide: REPORT_SETTINGS_REPOSITORY, useValue: reportSettings },
      { provide: UNRECOGNIZED_SITES_REPOSITORY, useValue: unrecognizedSites },
      {
        provide: GrantTrackingConsentUseCase,
        useValue: new GrantTrackingConsentUseCase(
          trackingConsent,
          reportSettings,
          clock,
        ),
      },
      {
        provide: DeclineTrackingConsentUseCase,
        useValue: new DeclineTrackingConsentUseCase(trackingConsent, clock),
      },
    ],
  });
  shell.fixture.autoDetectChanges();
  return shell;
};
