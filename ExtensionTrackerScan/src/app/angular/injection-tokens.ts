import { InjectionToken } from '@angular/core';
import { ReadingListRegistration } from '../core/reading-lists/domain/reading-lists';
import { ChapterWatchRepository } from '../core/new-chapters/ports/chapter-watch-repository.port';
import { ClockPort } from '../core/platform/ports/clock.port';
import { CoverRepository } from '../core/covers/ports/cover-repository.port';
import { ListAccountRepository } from '../core/reading-lists/ports/list-account-repository.port';
import { RatePromptRepository } from '../core/store-rating/ports/rate-prompt-repository.port';
import { ReportSettingsRepository } from '../core/consent/ports/report-settings-repository.port';
import { ScanRepository } from '../core/library/ports/scan-repository.port';
import { SeriesLinkRepository } from '../core/reading-lists/ports/series-link-repository.port';
import { SeriesSuggestionsRepository } from '../core/library/ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../core/diagnostics/ports/telemetry-recorder.port';
import { TrackingConsentRepository } from '../core/consent/ports/tracking-consent-repository.port';
import { UnrecognizedSitesRepository } from '../core/page-recognition/ports/unrecognized-sites-repository.port';
import { WatchSettingsRepository } from '../core/new-chapters/ports/watch-settings-repository.port';
import { ReadingListSyncPort } from './features/about/service/reading-list-sync.port';
import { TransactionPerformerPort } from '../core/platform/ports/transaction-performer.port';
import { CoverBackfillPort } from './features/scan-list/service/cover-backfill.port';
import { LibraryChangesPort } from './features/scan-list/service/library-changes.port';
import { NotificationPermissionPort } from './features/scan-list/service/notification-permission.port';
import { StoreListingPort } from './shell/service/store-listing.port';

export const SCAN_REPOSITORY = new InjectionToken<ScanRepository>(
  'ScanRepository',
);

export const CLOCK = new InjectionToken<ClockPort>('ClockPort');

export const COVER_REPOSITORY = new InjectionToken<CoverRepository>(
  'CoverRepository',
);

export const COVER_BACKFILL = new InjectionToken<CoverBackfillPort>(
  'CoverBackfillPort',
);

export const LIBRARY_CHANGES = new InjectionToken<LibraryChangesPort>(
  'LibraryChangesPort',
);

export const CHAPTER_WATCH_REPOSITORY =
  new InjectionToken<ChapterWatchRepository>('ChapterWatchRepository');

export const WATCH_SETTINGS_REPOSITORY =
  new InjectionToken<WatchSettingsRepository>('WatchSettingsRepository');

export const NOTIFICATION_PERMISSION =
  new InjectionToken<NotificationPermissionPort>('NotificationPermissionPort');

export const REPORT_SETTINGS_REPOSITORY =
  new InjectionToken<ReportSettingsRepository>('ReportSettingsRepository');

export const STORE_LISTING = new InjectionToken<StoreListingPort>(
  'StoreListingPort',
);

export const RATE_PROMPT_REPOSITORY = new InjectionToken<RatePromptRepository>(
  'RatePromptRepository',
);

export const SERIES_SUGGESTIONS_REPOSITORY =
  new InjectionToken<SeriesSuggestionsRepository>(
    'SeriesSuggestionsRepository',
  );

export const TELEMETRY_RECORDER = new InjectionToken<TelemetryRecorderPort>(
  'TelemetryRecorderPort',
);

export const TRACKING_CONSENT_REPOSITORY =
  new InjectionToken<TrackingConsentRepository>('TrackingConsentRepository');

export const UNRECOGNIZED_SITES_REPOSITORY =
  new InjectionToken<UnrecognizedSitesRepository>(
    'UnrecognizedSitesRepository',
  );

export const OFFERED_READING_LISTS = new InjectionToken<
  readonly ReadingListRegistration[]
>('OfferedReadingLists');

export const LIST_ACCOUNT_REPOSITORY =
  new InjectionToken<ListAccountRepository>('ListAccountRepository');

export const SERIES_LINK_REPOSITORY = new InjectionToken<SeriesLinkRepository>(
  'SeriesLinkRepository',
);

export const READING_LIST_SYNC = new InjectionToken<ReadingListSyncPort>(
  'ReadingListSyncPort',
);

export const TRANSACTION_PERFORMER =
  new InjectionToken<TransactionPerformerPort>('TransactionPerformerPort');
