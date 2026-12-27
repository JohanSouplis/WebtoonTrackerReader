import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { ListAccount } from '../../../../../../core/reading-lists/domain/list-account';
import {
  ReadingList,
  READING_LISTS,
} from '../../../../../../core/reading-lists/domain/reading-lists';
import { FixedClock } from '../../../../../../core/platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryListAccountRepository } from '../../../../../../core/reading-lists/gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemoryListAuthorization } from '../../../../../../core/reading-lists/gateways/in-memory/in-memory-list-authorization.gateway';
import { InMemoryRatePromptRepository } from '../../../../../../core/store-rating/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryReportSettingsRepository } from '../../../../../../core/consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesLinkRepository } from '../../../../../../core/reading-lists/gateways/in-memory/in-memory-series-link-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTrackingConsentRepository } from '../../../../../../core/consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../../../../../core/platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { AnswerRatePromptUseCase } from '../../../../../../core/store-rating/use-cases/answer-rate-prompt.use-case';
import { ChangeParseReportsUseCase } from '../../../../../../core/consent/use-cases/change-parse-reports.use-case';
import { ConnectReadingListUseCase } from '../../../../../../core/reading-lists/use-cases/connect-reading-list.use-case';
import { DeclineTrackingConsentUseCase } from '../../../../../../core/consent/use-cases/decline-tracking-consent.use-case';
import { DisconnectReadingListUseCase } from '../../../../../../core/reading-lists/use-cases/disconnect-reading-list.use-case';
import {
  hostTrust,
  waiting,
} from '../../../../../../core/library/use-cases/pending-series.fixture';
import {
  aConnectedAccount,
  CONNECTED_AT,
} from '../../../../../../core/reading-lists/use-cases/reading-lists.fixture';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import { SendWholeLibraryUseCase } from '../../../../../../core/reading-lists/use-cases/send-whole-library.use-case';
import { StopIgnoringSiteUseCase } from '../../../../../../core/library/use-cases/stop-ignoring-site.use-case';
import {
  CLOCK,
  LIST_ACCOUNT_REPOSITORY,
  OFFERED_READING_LISTS,
  READING_LIST_SYNC,
  REPORT_SETTINGS_REPOSITORY,
  SCAN_REPOSITORY,
  SERIES_LINK_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  STORE_LISTING,
} from '../../../../../injection-tokens';
import { TrackingConsentStore } from '../../../../../shared/ui/tracking-consent/tracking-consent.store';
import { InMemoryReadingListSync } from '../../../gateways/in-memory-reading-list-sync.gateway';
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

  it('should connect then disconnect the account of a reading list', async () => {
    const { listAccounts } = await renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Connect AniList' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disconnect AniList' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Connect AniList' }),
    ).toBeInTheDocument();
    expect((await listAccounts.load()).size).toBe(0);
  });

  it('should show what is synced and send the rest of the library when the reader asks for it', async () => {
    await renderPage(undefined, {
      accounts: [['anilist', aConnectedAccount()]],
    });

    expect(await screen.findByText('1 series synced.')).toBeInTheDocument();
    expect(screen.getByText('1 series not found')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Send my whole library to AniList',
      }),
    );

    expect(
      await screen.findByText('1 series synced, 1 to send.'),
    ).toBeInTheDocument();
  });

  it('should show no reading list while none is offered', async () => {
    await renderPage(undefined, {
      offered: [],
      accounts: [['anilist', aConnectedAccount()]],
    });

    expect(
      screen.queryByText(/your list there follows the chapters/),
    ).not.toBeInTheDocument();
  });
});

const AFTER_CONNECTION = new Date(CONNECTED_AT.getTime() + 1000);

const BEFORE_CONNECTION = new Date(CONNECTED_AT.getTime() - 1000);

const renderPage = async (
  settingsRepository = new InMemoryReportSettingsRepository(),
  {
    offered = READING_LISTS,
    accounts = [],
    openReviews = jest.fn(),
    ratePromptRepository = new InMemoryRatePromptRepository(),
    suggestionsRepository = new InMemorySeriesSuggestionsRepository(),
    trackingConsent = new InMemoryTrackingConsentRepository('granted'),
  }: {
    offered?: typeof READING_LISTS;
    accounts?: [ReadingList, ListAccount][];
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
  const clock = new FixedClock(AFTER_CONNECTION);
  const listAccounts = new InMemoryListAccountRepository(new Map(accounts));
  const seriesLinks = new InMemorySeriesLinkRepository({
    anilist: {
      Synced: { kind: 'linked', mediaId: 1, settledChapter: 10 },
      'Not there': { kind: 'not-found', triedAt: AFTER_CONNECTION },
    },
  });
  await render(AboutPage, {
    providers: [
      { provide: CLOCK, useValue: clock },
      { provide: OFFERED_READING_LISTS, useValue: offered },
      { provide: LIST_ACCOUNT_REPOSITORY, useValue: listAccounts },
      { provide: SERIES_LINK_REPOSITORY, useValue: seriesLinks },
      {
        provide: SCAN_REPOSITORY,
        useValue: new InMemoryScanRepository([
          aScan({ title: 'Synced', chapter: 10, readAt: AFTER_CONNECTION }),
          aScan({ title: 'Not there', readAt: AFTER_CONNECTION }),
          aScan({ title: 'Read before', readAt: BEFORE_CONNECTION }),
        ]),
      },
      {
        provide: READING_LIST_SYNC,
        useValue: new InMemoryReadingListSync(
          new ConnectReadingListUseCase(
            new Map([['anilist', new InMemoryListAuthorization()]]),
            listAccounts,
            seriesLinks,
            clock,
          ),
          new DisconnectReadingListUseCase(listAccounts, seriesLinks),
          new SendWholeLibraryUseCase(listAccounts),
        ),
      },
      { provide: REPORT_SETTINGS_REPOSITORY, useValue: settingsRepository },
      {
        provide: SERIES_SUGGESTIONS_REPOSITORY,
        useValue: suggestionsRepository,
      },
      {
        provide: StopIgnoringSiteUseCase,
        useValue: new StopIgnoringSiteUseCase(
          suggestionsRepository,
          new InMemoryTransactionPerformer(),
        ),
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
          new InMemoryTransactionPerformer(),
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
  return { consentStore, listAccounts };
};
