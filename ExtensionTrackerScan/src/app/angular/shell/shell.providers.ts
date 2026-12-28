import { ErrorHandler, inject, Provider } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ChromeRuntimeTelemetryRecorder } from '../../core/diagnostics/gateways/chrome-runtime-telemetry-recorder.gateway';
import { ChromeStorageRatePromptRepository } from '../../core/store-rating/gateways/chrome-storage-rate-prompt-repository.gateway';
import { ChromeStorageReportSettingsRepository } from '../../core/consent/gateways/chrome-storage-report-settings-repository.gateway';
import { ChromeStorageSeriesSuggestionsRepository } from '../../core/library/gateways/chrome-storage-series-suggestions-repository.gateway';
import { ChromeStorageUnrecognizedSitesRepository } from '../../core/page-recognition/gateways/chrome-storage-unrecognized-sites-repository.gateway';
import { ChromeStorageTrackingConsentRepository } from '../../core/consent/gateways/chrome-storage-tracking-consent-repository.gateway';
import { DEV_DUE_RATE_PROMPT } from '../../core/store-rating/gateways/in-memory/dev-rate-prompt';
import { DEV_SERIES_SUGGESTIONS } from '../../core/library/gateways/in-memory/dev-series-suggestions';
import { DEV_UNRECOGNIZED_SITES } from '../../core/page-recognition/gateways/in-memory/dev-unrecognized-sites';
import { InMemoryRatePromptRepository } from '../../core/store-rating/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryReportSettingsRepository } from '../../core/consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../core/diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../core/consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../core/platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../../core/page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { SystemClock } from '../../core/platform/gateways/system-clock.gateway';
import { WebLockTransactionPerformer } from '../../core/platform/gateways/web-lock-transaction-performer.gateway';
import { AnswerRatePromptUseCase } from '../../core/store-rating/use-cases/answer-rate-prompt.use-case';
import { DeclineTrackingConsentUseCase } from '../../core/consent/use-cases/decline-tracking-consent.use-case';
import { GrantTrackingConsentUseCase } from '../../core/consent/use-cases/grant-tracking-consent.use-case';
import {
  RATE_PROMPT_REPOSITORY,
  REPORT_SETTINGS_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  STORE_LISTING,
  TELEMETRY_RECORDER,
  TRACKING_CONSENT_REPOSITORY,
  TRANSACTION_PERFORMER,
  UNRECOGNIZED_SITES_REPOSITORY,
} from '../injection-tokens';
import { ChromeStoreListing } from './gateways/chrome-store-listing.gateway';
import { InMemoryStoreListing } from './gateways/in-memory-store-listing.gateway';
import { TelemetryErrorHandler } from './gateways/telemetry-error-handler.gateway';

const devRatePrompt = () =>
  new URLSearchParams(location.search).has('rate-prompt-due')
    ? DEV_DUE_RATE_PROMPT
    : undefined;

const devSeriesSuggestions = () =>
  new URLSearchParams(location.search).has('pending-series')
    ? DEV_SERIES_SUGGESTIONS
    : undefined;

const devUnrecognizedSites = () =>
  new URLSearchParams(location.search).has('unrecognized-sites')
    ? DEV_UNRECOGNIZED_SITES
    : undefined;

const devTrackingConsent = () =>
  new URLSearchParams(location.search).has('consent-not-asked')
    ? 'not-asked'
    : 'granted';

export const SHELL_PROVIDERS: Provider[] = [
  {
    provide: STORE_LISTING,
    useFactory: () =>
      environment.production
        ? new ChromeStoreListing()
        : new InMemoryStoreListing(),
  },
  {
    provide: RATE_PROMPT_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageRatePromptRepository()
        : new InMemoryRatePromptRepository(devRatePrompt()),
  },
  {
    provide: SERIES_SUGGESTIONS_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageSeriesSuggestionsRepository()
        : new InMemorySeriesSuggestionsRepository(devSeriesSuggestions()),
  },
  {
    provide: UNRECOGNIZED_SITES_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageUnrecognizedSitesRepository()
        : new InMemoryUnrecognizedSitesRepository(devUnrecognizedSites()),
  },
  {
    provide: AnswerRatePromptUseCase,
    useFactory: () =>
      new AnswerRatePromptUseCase(
        inject(RATE_PROMPT_REPOSITORY),
        new SystemClock(),
        inject(TRANSACTION_PERFORMER),
      ),
  },
  {
    provide: TELEMETRY_RECORDER,
    useFactory: () =>
      environment.production
        ? new ChromeRuntimeTelemetryRecorder()
        : new InMemoryTelemetryRecorder(),
  },
  {
    provide: TRANSACTION_PERFORMER,
    useFactory: () =>
      environment.production
        ? new WebLockTransactionPerformer()
        : new InMemoryTransactionPerformer(),
  },
  { provide: ErrorHandler, useClass: TelemetryErrorHandler },
  {
    provide: TRACKING_CONSENT_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageTrackingConsentRepository()
        : new InMemoryTrackingConsentRepository(devTrackingConsent()),
  },
  {
    provide: REPORT_SETTINGS_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageReportSettingsRepository()
        : new InMemoryReportSettingsRepository(),
  },
  {
    provide: GrantTrackingConsentUseCase,
    useFactory: () =>
      new GrantTrackingConsentUseCase(
        inject(TRACKING_CONSENT_REPOSITORY),
        inject(REPORT_SETTINGS_REPOSITORY),
        new SystemClock(),
      ),
  },
  {
    provide: DeclineTrackingConsentUseCase,
    useFactory: () =>
      new DeclineTrackingConsentUseCase(
        inject(TRACKING_CONSENT_REPOSITORY),
        new SystemClock(),
      ),
  },
];
