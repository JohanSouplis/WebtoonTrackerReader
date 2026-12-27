import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { FixedClock } from '../../../../../../core/gateways/in-memory/fixed-clock.gateway';
import { InMemoryRatePromptRepository } from '../../../../../../core/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryReportSettingsRepository } from '../../../../../../core/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../../../../../core/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTrackingConsentRepository } from '../../../../../../core/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { AnswerRatePromptUseCase } from '../../../../../../core/use-cases/answer-rate-prompt.use-case';
import { ChangeParseReportsUseCase } from '../../../../../../core/use-cases/change-parse-reports.use-case';
import { DeclineTrackingConsentUseCase } from '../../../../../../core/use-cases/decline-tracking-consent.use-case';
import {
  hostTrust,
  waiting,
} from '../../../../../../core/use-cases/pending-series.fixture';
import { StopIgnoringSiteUseCase } from '../../../../../../core/use-cases/stop-ignoring-site.use-case';
import {
  REPORT_SETTINGS_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  STORE_LISTING,
} from '../../../../../injection-tokens';
import { TrackingConsentStore } from '../../../../../shared/ui/tracking-consent/tracking-consent.store';
import { AboutPage } from './about.page';

describe('AboutPage', () => {
  it('should save the reports off when the reader turns their switch off', async () => {
    const settingsRepository = new InMemoryReportSettingsRepository();
    await renderPage(settingsRepository);

    await userEvent.click(
      screen.getByRole('switch', { name: 'Send diagnostics to the developer' }),
    );

    expect(await settingsRepository.load()).toEqual({
      sendsParseReports: false,
    });
    expect(
      screen.getByRole('switch', { name: 'Send diagnostics to the developer' }),
    ).not.toBeChecked();
  });

  it('should show the reports off when the reader turned them off before', async () => {
    await renderPage(
      new InMemoryReportSettingsRepository({ sendsParseReports: false }),
    );

    expect(
      await screen.findByRole('switch', {
        name: 'Send diagnostics to the developer',
        checked: false,
      }),
    ).toBeInTheDocument();
  });

  it('should decline the tracking when the reader stops it', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('granted');
    const { consentStore } = await renderPage(
      new InMemoryReportSettingsRepository(),
      { trackingConsent },
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Stop tracking' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Turn on tracking' }),
    ).toBeInTheDocument();
    expect(await trackingConsent.load()).toBe('declined');
    expect(consentStore.view()).toEqual({
      kind: 'answered',
      choice: 'declined',
    });
  });

  it('should ask for the consent again without granting it when the reader turns the tracking on', async () => {
    const trackingConsent = new InMemoryTrackingConsentRepository('declined');
    const { consentStore } = await renderPage(
      new InMemoryReportSettingsRepository({ sendsParseReports: false }),
      { trackingConsent },
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Turn on tracking' }),
    );

    await waitFor(() =>
      expect(consentStore.view()).toEqual({
        kind: 'asking',
        reportSettings: { sendsParseReports: false },
      }),
    );
    expect(await trackingConsent.load()).toBe('declined');
  });

  it('should suggest the new series of an ignored site again when the reader stops ignoring it', async () => {
    const suggestionsRepository = new InMemorySeriesSuggestionsRepository(
      waiting([], [hostTrust({ host: 'mangathrill.com', dismissedInARow: 2 })]),
    );
    await renderPage(new InMemoryReportSettingsRepository(), {
      suggestionsRepository,
    });

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Stop ignoring mangathrill.com',
      }),
    );

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Sites you ignore' }),
      ).not.toBeInTheDocument(),
    );
    expect((await suggestionsRepository.load()).ignoredHosts()).toEqual([]);
  });

  it('should never ask for a rating again and then open the reviews when Rate the extension is clicked', async () => {
    const ratePromptRepository = new InMemoryRatePromptRepository();
    const statesWhenOpened: unknown[] = [];
    await renderPage(new InMemoryReportSettingsRepository(), {
      ratePromptRepository,
      openReviews: () =>
        void ratePromptRepository
          .load()
          .then((ratePrompt) => statesWhenOpened.push(ratePrompt?.state)),
    });

    await userEvent.click(
      screen.getByRole('button', { name: 'Rate the extension' }),
    );

    await waitFor(() => expect(statesWhenOpened).toEqual([{ kind: 'rated' }]));
  });
});

const renderPage = async (
  settingsRepository: InMemoryReportSettingsRepository,
  {
    openReviews = jest.fn(),
    ratePromptRepository = new InMemoryRatePromptRepository(),
    suggestionsRepository = new InMemorySeriesSuggestionsRepository(),
    trackingConsent = new InMemoryTrackingConsentRepository('granted'),
  }: {
    openReviews?: () => void;
    ratePromptRepository?: InMemoryRatePromptRepository;
    suggestionsRepository?: InMemorySeriesSuggestionsRepository;
    trackingConsent?: InMemoryTrackingConsentRepository;
  } = {},
) => {
  const consentStore = new TrackingConsentStore();
  const consent = await trackingConsent.load();
  if (consent !== 'not-asked') {
    consentStore.showAnswer(consent);
  }
  await render(AboutPage, {
    providers: [
      { provide: REPORT_SETTINGS_REPOSITORY, useValue: settingsRepository },
      {
        provide: SERIES_SUGGESTIONS_REPOSITORY,
        useValue: suggestionsRepository,
      },
      {
        provide: StopIgnoringSiteUseCase,
        useValue: new StopIgnoringSiteUseCase(suggestionsRepository),
      },
      {
        provide: ChangeParseReportsUseCase,
        useValue: new ChangeParseReportsUseCase(settingsRepository),
      },
      { provide: STORE_LISTING, useValue: { openReviews } },
      {
        provide: AnswerRatePromptUseCase,
        useValue: new AnswerRatePromptUseCase(
          ratePromptRepository,
          new FixedClock(),
        ),
      },
      { provide: TrackingConsentStore, useValue: consentStore },
      {
        provide: DeclineTrackingConsentUseCase,
        useValue: new DeclineTrackingConsentUseCase(
          trackingConsent,
          new FixedClock(),
        ),
      },
    ],
  });
  return { consentStore };
};
