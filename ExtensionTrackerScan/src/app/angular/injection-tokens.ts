import { InjectionToken } from '@angular/core';
import { ReadingListRegistration } from '../core/domain/reading-lists';
import { ChapterWatchRepository } from '../core/ports/chapter-watch-repository.port';
import { ClockPort } from '../core/ports/clock.port';
import { CoverRepository } from '../core/ports/cover-repository.port';
import { ListAccountRepository } from '../core/ports/list-account-repository.port';
import { RatePromptRepository } from '../core/ports/rate-prompt-repository.port';
import { ReportSettingsRepository } from '../core/ports/report-settings-repository.port';
import { ScanRepository } from '../core/ports/scan-repository.port';
import { SeriesLinkRepository } from '../core/ports/series-link-repository.port';
import { SeriesSuggestionsRepository } from '../core/ports/series-suggestions-repository.port';
import { TelemetryRecorderPort } from '../core/ports/telemetry-recorder.port';
import { TrackingConsentRepository } from '../core/ports/tracking-consent-repository.port';
import { WatchSettingsRepository } from '../core/ports/watch-settings-repository.port';
import { ReadingListSyncPort } from './features/about/service/reading-list-sync.port';
import { TransactionPerformerPort } from '../core/ports/transaction-performer.port';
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
