import { Container } from 'inversify';

import {
  CONFIGURED_READING_LISTS,
  ReadingList,
  ReadingListRegistration,
} from './reading-lists/domain/reading-lists';
import { AniListAuthorization } from './reading-lists/gateways/anilist-authorization.gateway';
import { AniListReadingList } from './reading-lists/gateways/anilist-reading-list.gateway';
import { ChromeBrowserHistory } from './library/gateways/chrome-browser-history.gateway';
import { ChromeConsentScreen } from './consent/gateways/chrome-consent-screen.gateway';
import { ChromeNewChapterAlerts } from './new-chapters/gateways/chrome-new-chapter-alerts.gateway';
import { ChromeCoverImages } from './covers/gateways/chrome-cover-image.gateway';
import { ChromeOffscreenPageReader } from './page-recognition/gateways/chrome-offscreen-page-reader.gateway';
import { ChromeStorageChapterWatchRepository } from './new-chapters/gateways/chrome-storage-chapter-watch-repository.gateway';
import { ChromeStorageCoverRepository } from './covers/gateways/chrome-storage-cover-repository.gateway';
import { ChromeStorageHostProfileRepository } from './new-chapters/gateways/chrome-storage-host-profile-repository.gateway';
import { ChromeStorageListAccountRepository } from './reading-lists/gateways/chrome-storage-list-account-repository.gateway';
import { ChromeStorageRatePromptRepository } from './store-rating/gateways/chrome-storage-rate-prompt-repository.gateway';
import { ChromeStorageReportSettingsRepository } from './consent/gateways/chrome-storage-report-settings-repository.gateway';
import { ChromeStorageScanRepository } from './library/gateways/chrome-storage-scan-repository.gateway';
import { ChromeStorageSeriesLinkRepository } from './reading-lists/gateways/chrome-storage-series-link-repository.gateway';
import { ChromeStorageSeriesSuggestionsRepository } from './library/gateways/chrome-storage-series-suggestions-repository.gateway';
import { ChromeStorageTelemetryLog } from './diagnostics/gateways/chrome-storage-telemetry-log.gateway';
import { ChromeStorageTrackingConsentRepository } from './consent/gateways/chrome-storage-tracking-consent-repository.gateway';
import { ChromeStorageUnrecognizedSitesRepository } from './page-recognition/gateways/chrome-storage-unrecognized-sites-repository.gateway';
import { ChromeStorageWatchSettingsRepository } from './new-chapters/gateways/chrome-storage-watch-settings-repository.gateway';
import { DiscordCrashReporter } from './page-recognition/gateways/discord-crash-reporter.gateway';
import { DiscordTelemetry } from './diagnostics/gateways/discord-telemetry.gateway';
import { FetchWebPages } from './new-chapters/gateways/fetch-web-page.gateway';
import { InProcessTelemetryRecorder } from './diagnostics/gateways/in-process-telemetry-recorder.gateway';
import { MyAnimeListAuthorization } from './reading-lists/gateways/myanimelist-authorization.gateway';
import { MyAnimeListReadingList } from './reading-lists/gateways/myanimelist-reading-list.gateway';
import { SystemClock } from './platform/gateways/system-clock.gateway';
import { SystemTimer } from './platform/gateways/system-timer.gateway';
import { ListAuthorizationPort } from './reading-lists/ports/list-authorization.port';
import { ReadingListPort } from './reading-lists/ports/reading-list.port';
import { WebLockTransactionPerformer } from './platform/gateways/web-lock-transaction-performer.gateway';
import { AskForTrackingConsentUseCase } from './consent/use-cases/ask-for-tracking-consent.use-case';
import { BackfillCoversUseCase } from './covers/use-cases/backfill-covers.use-case';
import { CheckNewChaptersUseCase } from './new-chapters/use-cases/check-new-chapters.use-case';
import { ConnectReadingListUseCase } from './reading-lists/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from './reading-lists/use-cases/disconnect-reading-list.use-case';
import { ImportReadingHistoryUseCase } from './library/use-cases/import-reading-history.use-case';
import { RecordCoverUseCase } from './covers/use-cases/record-cover.use-case';
import { RecordFirstUseUseCase } from './store-rating/use-cases/record-first-use.use-case';
import { RecordTelemetryUseCase } from './diagnostics/use-cases/record-telemetry.use-case';
import { RecordVisitedPageUseCase } from './library/use-cases/record-visited-page.use-case';
import { SendDailyDigestUseCase } from './diagnostics/use-cases/send-daily-digest.use-case';
import { SendWholeLibraryUseCase } from './reading-lists/use-cases/send-whole-library.use-case';
import { ShowNewChapterCountUseCase } from './new-chapters/use-cases/show-new-chapter-count.use-case';
import { SyncReadingListsUseCase } from './reading-lists/use-cases/sync-reading-lists.use-case';

const container = new Container();
container
  .bind(RecordTelemetryUseCase)
  .toDynamicValue(
    () =>
      new RecordTelemetryUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageReportSettingsRepository(),
        new ChromeStorageTelemetryLog(),
        new DiscordTelemetry(),
        new SystemClock(),
      ),
  );
container
  .bind(SendDailyDigestUseCase)
  .toDynamicValue(
    () =>
      new SendDailyDigestUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageReportSettingsRepository(),
        new ChromeStorageTelemetryLog(),
        new DiscordTelemetry(),
        new SystemClock(),
      ),
  );
const telemetryRecorder = () =>
  new InProcessTelemetryRecorder((event) =>
    container.get(RecordTelemetryUseCase).execute(event),
  );
container
  .bind(RecordVisitedPageUseCase)
  .toDynamicValue(
    () =>
      new RecordVisitedPageUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageScanRepository(),
        new ChromeStorageSeriesSuggestionsRepository(),
        new ChromeStorageUnrecognizedSitesRepository(),
        new DiscordCrashReporter(),
        new ChromeStorageReportSettingsRepository(),
        new SystemClock(),
        telemetryRecorder(),
        new WebLockTransactionPerformer(),
      ),
  );
container
  .bind(ImportReadingHistoryUseCase)
  .toDynamicValue(
    () =>
      new ImportReadingHistoryUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeBrowserHistory(new SystemClock()),
        new ChromeStorageScanRepository(),
        new ChromeStorageSeriesSuggestionsRepository(),
        new DiscordCrashReporter(),
        new ChromeStorageReportSettingsRepository(),
        telemetryRecorder(),
        new WebLockTransactionPerformer(),
      ),
  );
container
  .bind(RecordCoverUseCase)
  .toDynamicValue(
    () =>
      new RecordCoverUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageScanRepository(),
        new ChromeStorageCoverRepository(),
        new ChromeOffscreenPageReader(),
        new ChromeCoverImages(),
        new SystemClock(),
        telemetryRecorder(),
        new WebLockTransactionPerformer(),
      ),
  );
container
  .bind(BackfillCoversUseCase)
  .toDynamicValue(
    () =>
      new BackfillCoversUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageScanRepository(),
        new ChromeStorageCoverRepository(),
        new ChromeOffscreenPageReader(),
        new ChromeCoverImages(),
        new SystemClock(),
        telemetryRecorder(),
        new WebLockTransactionPerformer(),
      ),
  );

container
  .bind(CheckNewChaptersUseCase)
  .toDynamicValue(
    () =>
      new CheckNewChaptersUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageScanRepository(),
        new ChromeStorageChapterWatchRepository(),
        new ChromeStorageHostProfileRepository(),
        new ChromeStorageWatchSettingsRepository(),
        new FetchWebPages(),
        new SystemTimer(),
        new ChromeNewChapterAlerts(),
        new SystemClock(),
        telemetryRecorder(),
        new WebLockTransactionPerformer(),
      ),
  );
container
  .bind(ShowNewChapterCountUseCase)
  .toDynamicValue(
    () =>
      new ShowNewChapterCountUseCase(
        new ChromeStorageScanRepository(),
        new ChromeStorageChapterWatchRepository(),
        new ChromeNewChapterAlerts(),
      ),
  );
container
  .bind(RecordFirstUseUseCase)
  .toDynamicValue(
    () =>
      new RecordFirstUseUseCase(
        new ChromeStorageRatePromptRepository(),
        new SystemClock(),
        new WebLockTransactionPerformer(),
      ),
  );
container
  .bind(AskForTrackingConsentUseCase)
  .toDynamicValue(
    () =>
      new AskForTrackingConsentUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeConsentScreen(),
      ),
  );

const READING_LIST_GATEWAYS: Record<
  ReadingList,
  (registration: ReadingListRegistration) => ReadingListPort
> = {
  anilist: () => new AniListReadingList(),
  myanimelist: ({ clientId }) => new MyAnimeListReadingList(clientId),
};
const AUTHORIZATION_GATEWAYS: Record<
  ReadingList,
  (registration: ReadingListRegistration) => ListAuthorizationPort
> = {
  anilist: ({ clientId }) => new AniListAuthorization(clientId),
  myanimelist: ({ clientId }) => new MyAnimeListAuthorization(clientId),
};
container
  .bind(ConnectReadingListUseCase)
  .toDynamicValue(
    () =>
      new ConnectReadingListUseCase(
        new Map(
          CONFIGURED_READING_LISTS.map((registration) => [
            registration.id,
            AUTHORIZATION_GATEWAYS[registration.id](registration),
          ]),
        ),
        new ChromeStorageListAccountRepository(),
        new ChromeStorageSeriesLinkRepository(),
        new SystemClock(),
      ),
  );
container
  .bind(DisconnectReadingListUseCase)
  .toDynamicValue(
    () =>
      new DisconnectReadingListUseCase(
        new ChromeStorageListAccountRepository(),
        new ChromeStorageSeriesLinkRepository(),
      ),
  );
container
  .bind(SendWholeLibraryUseCase)
  .toDynamicValue(
    () => new SendWholeLibraryUseCase(new ChromeStorageListAccountRepository()),
  );
container
  .bind(SyncReadingListsUseCase)
  .toDynamicValue(
    () =>
      new SyncReadingListsUseCase(
        new ChromeStorageTrackingConsentRepository(),
        new ChromeStorageListAccountRepository(),
        new ChromeStorageScanRepository(),
        new ChromeStorageSeriesLinkRepository(),
        new Map(
          CONFIGURED_READING_LISTS.map((registration) => [
            registration.id,
            READING_LIST_GATEWAYS[registration.id](registration),
          ]),
        ),
        new SystemTimer(),
        new SystemClock(),
      ),
  );

export { container };
