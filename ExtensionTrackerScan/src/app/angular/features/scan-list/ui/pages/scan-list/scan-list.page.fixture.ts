import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { render, screen, within } from '@testing-library/angular';
import { FixedClock } from '../../../../../../core/platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryChapterWatchRepository } from '../../../../../../core/new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../../../../../core/covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryRatePromptRepository } from '../../../../../../core/store-rating/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../../../../../core/diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryWatchSettingsRepository } from '../../../../../../core/new-chapters/gateways/in-memory/in-memory-watch-settings-repository.gateway';
import { AnswerRatePromptUseCase } from '../../../../../../core/store-rating/use-cases/answer-rate-prompt.use-case';
import { AskForRatingUseCase } from '../../../../../../core/store-rating/use-cases/ask-for-rating.use-case';
import { ChangeCheckIntervalUseCase } from '../../../../../../core/new-chapters/use-cases/change-check-interval.use-case';
import { ClearRatingUseCase } from '../../../../../../core/library/use-cases/clear-rating.use-case';
import { ConfirmPendingSeriesUseCase } from '../../../../../../core/library/use-cases/confirm-pending-series.use-case';
import { ConfirmSiteSeriesUseCase } from '../../../../../../core/library/use-cases/confirm-site-series.use-case';
import { DeleteScanUseCase } from '../../../../../../core/library-upkeep/use-cases/delete-scan.use-case';
import { DismissPendingSeriesUseCase } from '../../../../../../core/library/use-cases/dismiss-pending-series.use-case';
import { MergeScansUseCase } from '../../../../../../core/library-upkeep/use-cases/merge-scans.use-case';
import { RateScanUseCase } from '../../../../../../core/library/use-cases/rate-scan.use-case';
import { RecordNewChapterOpenedUseCase } from '../../../../../../core/store-rating/use-cases/record-new-chapter-opened.use-case';
import { RenameScanUseCase } from '../../../../../../core/library-upkeep/use-cases/rename-scan.use-case';
import { RestoreScanUseCase } from '../../../../../../core/library-upkeep/use-cases/restore-scan.use-case';
import { StopIgnoringSiteUseCase } from '../../../../../../core/library/use-cases/stop-ignoring-site.use-case';
import { ToggleFavoriteUseCase } from '../../../../../../core/library/use-cases/toggle-favorite.use-case';
import { UnmergeScansUseCase } from '../../../../../../core/library-upkeep/use-cases/unmerge-scans.use-case';
import {
  CHAPTER_WATCH_REPOSITORY,
  CLOCK,
  COVER_BACKFILL,
  COVER_REPOSITORY,
  LIBRARY_CHANGES,
  NOTIFICATION_PERMISSION,
  SCAN_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  STORE_LISTING,
  WATCH_SETTINGS_REPOSITORY,
} from '../../../../../injection-tokens';
import { InMemoryCoverBackfill } from '../../../gateways/in-memory-cover-backfill.gateway';
import { InMemoryLibraryChanges } from '../../../gateways/in-memory-library-changes.gateway';
import { InMemoryNotificationPermission } from '../../../gateways/in-memory-notification-permission.gateway';
import { InMemoryTransactionPerformer } from '../../../../../../core/platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { CoverBackfillPort } from '../../../service/cover-backfill.port';
import { ScanListPage } from './scan-list.page';
import userEvent from '@testing-library/user-event';

export const library = () => screen.getByRole('list', { name: 'Library' });

export const chooseMoreAction = async (title: string, action: string) => {
  await userEvent.click(
    within(await rowOf(title)).getByRole('button', {
      name: `More actions for ${title}`,
    }),
  );
  await userEvent.click(screen.getByRole('menuitem', { name: action }));
};

export const rowOf = async (title: string): Promise<HTMLElement> => {
  const link = await screen.findByRole('link', { name: title });
  const row = link.closest('li');
  if (!row) {
    throw new Error(`No row for ${title}`);
  }
  return row;
};

export const renderPage = (
  scanRepository: InMemoryScanRepository,
  {
    coverRepository = new InMemoryCoverRepository(),
    coverBackfill = new InMemoryCoverBackfill(),
    watchRepository = new InMemoryChapterWatchRepository(),
    settingsRepository = new InMemoryWatchSettingsRepository(),
    notificationPermission = new InMemoryNotificationPermission(),
    ratePromptRepository = new InMemoryRatePromptRepository(),
    openReviews = jest.fn(),
    suggestionsRepository = new InMemorySeriesSuggestionsRepository(),
    libraryChanges = new InMemoryLibraryChanges(),
  }: {
    libraryChanges?: InMemoryLibraryChanges;
    suggestionsRepository?: InMemorySeriesSuggestionsRepository;
    coverRepository?: InMemoryCoverRepository;
    coverBackfill?: CoverBackfillPort;
    watchRepository?: InMemoryChapterWatchRepository;
    settingsRepository?: InMemoryWatchSettingsRepository;
    notificationPermission?: InMemoryNotificationPermission;
    ratePromptRepository?: InMemoryRatePromptRepository;
    openReviews?: () => void;
  } = {},
) =>
  render(ScanListPage, {
    providers: [
      provideNoopAnimations(),
      { provide: SCAN_REPOSITORY, useValue: scanRepository },
      { provide: COVER_REPOSITORY, useValue: coverRepository },
      { provide: COVER_BACKFILL, useValue: coverBackfill },
      { provide: LIBRARY_CHANGES, useValue: libraryChanges },
      { provide: CHAPTER_WATCH_REPOSITORY, useValue: watchRepository },
      { provide: WATCH_SETTINGS_REPOSITORY, useValue: settingsRepository },
      { provide: NOTIFICATION_PERMISSION, useValue: notificationPermission },
      { provide: CLOCK, useValue: new FixedClock() },
      {
        provide: ChangeCheckIntervalUseCase,
        useValue: new ChangeCheckIntervalUseCase(settingsRepository),
      },
      {
        provide: DeleteScanUseCase,
        useValue: new DeleteScanUseCase(
          scanRepository,
          coverRepository,
          watchRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: RestoreScanUseCase,
        useValue: new RestoreScanUseCase(
          scanRepository,
          coverRepository,
          watchRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: RenameScanUseCase,
        useValue: new RenameScanUseCase(
          scanRepository,
          coverRepository,
          watchRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: MergeScansUseCase,
        useValue: new MergeScansUseCase(
          scanRepository,
          coverRepository,
          watchRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: UnmergeScansUseCase,
        useValue: new UnmergeScansUseCase(
          scanRepository,
          coverRepository,
          watchRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: ToggleFavoriteUseCase,
        useValue: new ToggleFavoriteUseCase(
          scanRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: ClearRatingUseCase,
        useValue: new ClearRatingUseCase(
          scanRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: RateScanUseCase,
        useValue: new RateScanUseCase(
          scanRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      { provide: STORE_LISTING, useValue: { openReviews } },
      {
        provide: SERIES_SUGGESTIONS_REPOSITORY,
        useValue: suggestionsRepository,
      },
      {
        provide: ConfirmPendingSeriesUseCase,
        useValue: new ConfirmPendingSeriesUseCase(
          scanRepository,
          suggestionsRepository,
          new InMemoryTelemetryRecorder(),
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: ConfirmSiteSeriesUseCase,
        useValue: new ConfirmSiteSeriesUseCase(
          scanRepository,
          suggestionsRepository,
          new InMemoryTelemetryRecorder(),
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: DismissPendingSeriesUseCase,
        useValue: new DismissPendingSeriesUseCase(
          suggestionsRepository,
          new InMemoryTelemetryRecorder(),
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: StopIgnoringSiteUseCase,
        useValue: new StopIgnoringSiteUseCase(
          suggestionsRepository,
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: AskForRatingUseCase,
        useValue: new AskForRatingUseCase(
          ratePromptRepository,
          scanRepository,
          new FixedClock(),
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: AnswerRatePromptUseCase,
        useValue: new AnswerRatePromptUseCase(
          ratePromptRepository,
          new FixedClock(),
          new InMemoryTransactionPerformer(),
        ),
      },
      {
        provide: RecordNewChapterOpenedUseCase,
        useValue: new RecordNewChapterOpenedUseCase(ratePromptRepository),
      },
    ],
  });
