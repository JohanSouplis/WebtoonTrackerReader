import { Container } from 'inversify';

import {
  CONFIGURED_READING_LISTS,
  ReadingList,
  ReadingListRegistration,
} from './domain/reading-lists';
import { AniListAuthorization } from './gateways/anilist-authorization.gateway';
import { AniListReadingList } from './gateways/anilist-reading-list.gateway';
import { ChromeBrowserHistory } from './gateways/chrome-browser-history.gateway';
import { ChromeConsentScreen } from './gateways/chrome-consent-screen.gateway';
import { ChromeNewChapterAlerts } from './gateways/chrome-new-chapter-alerts.gateway';
import { ChromeCoverImages } from './gateways/chrome-cover-image.gateway';
import { ChromeOffscreenPageReader } from './gateways/chrome-offscreen-page-reader.gateway';
import { ChromeStorageChapterWatchRepository } from './gateways/chrome-storage-chapter-watch-repository.gateway';
import { ChromeStorageCoverRepository } from './gateways/chrome-storage-cover-repository.gateway';
import { ChromeStorageHostProfileRepository } from './gateways/chrome-storage-host-profile-repository.gateway';
import { ChromeStorageListAccountRepository } from './gateways/chrome-storage-list-account-repository.gateway';
import { ChromeStorageRatePromptRepository } from './gateways/chrome-storage-rate-prompt-repository.gateway';
import { ChromeStorageReportSettingsRepository } from './gateways/chrome-storage-report-settings-repository.gateway';
import { ChromeStorageScanRepository } from './gateways/chrome-storage-scan-repository.gateway';
import { ChromeStorageSeriesLinkRepository } from './gateways/chrome-storage-series-link-repository.gateway';
import { ChromeStorageSeriesSuggestionsRepository } from './gateways/chrome-storage-series-suggestions-repository.gateway';
import { ChromeStorageTelemetryLog } from './gateways/chrome-storage-telemetry-log.gateway';
import { ChromeStorageTrackingConsentRepository } from './gateways/chrome-storage-tracking-consent-repository.gateway';
import { ChromeStorageWatchSettingsRepository } from './gateways/chrome-storage-watch-settings-repository.gateway';
import { DiscordCrashReporter } from './gateways/discord-crash-reporter.gateway';
import { DiscordTelemetry } from './gateways/discord-telemetry.gateway';
import { FetchWebPages } from './gateways/fetch-web-page.gateway';
import { InProcessTelemetryRecorder } from './gateways/in-process-telemetry-recorder.gateway';
import { MyAnimeListAuthorization } from './gateways/myanimelist-authorization.gateway';
import { MyAnimeListReadingList } from './gateways/myanimelist-reading-list.gateway';
import { SystemClock } from './gateways/system-clock.gateway';
import { SystemTimer } from './gateways/system-timer.gateway';
import { ListAuthorizationPort } from './ports/list-authorization.port';
import { ReadingListPort } from './ports/reading-list.port';
import { WebLockTransactionPerformer } from './gateways/web-lock-transaction-performer.gateway';
import { AskForTrackingConsentUseCase } from './use-cases/ask-for-tracking-consent.use-case';
import { BackfillCoversUseCase } from './use-cases/backfill-covers.use-case';
import { CheckNewChaptersUseCase } from './use-cases/check-new-chapters.use-case';
import { ConnectReadingListUseCase } from './use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from './use-cases/disconnect-reading-list.use-case';
import { ImportReadingHistoryUseCase } from './use-cases/import-reading-history.use-case';
import { RecordCoverUseCase } from './use-cases/record-cover.use-case';
import { RecordFirstUseUseCase } from './use-cases/record-first-use.use-case';
import { RecordTelemetryUseCase } from './use-cases/record-telemetry.use-case';
import { RecordVisitedPageUseCase } from './use-cases/record-visited-page.use-case';
import { SendDailyDigestUseCase } from './use-cases/send-daily-digest.use-case';
import { SendWholeLibraryUseCase } from './use-cases/send-whole-library.use-case';
import { ShowNewChapterCountUseCase } from './use-cases/show-new-chapter-count.use-case';
import { SyncReadingListsUseCase } from './use-cases/sync-reading-lists.use-case';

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
