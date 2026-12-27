import { inject, Provider } from '@angular/core';
import { environment } from '../../../../environments/environment';
import {
  CONFIGURED_READING_LISTS,
  READING_LISTS,
} from '../../../core/domain/reading-lists';
import { ChromeStorageListAccountRepository } from '../../../core/gateways/chrome-storage-list-account-repository.gateway';
import { ChromeStorageScanRepository } from '../../../core/gateways/chrome-storage-scan-repository.gateway';
import { ChromeStorageSeriesLinkRepository } from '../../../core/gateways/chrome-storage-series-link-repository.gateway';
import {
  DEV_ANILIST_LINKS,
  DEV_LIST_ACCOUNTS,
} from '../../../core/gateways/in-memory/dev-reading-lists';
import { DEV_SCANS } from '../../../core/gateways/in-memory/dev-scans';
import { InMemoryListAccountRepository } from '../../../core/gateways/in-memory/in-memory-list-account-repository.gateway';
import { InMemoryListAuthorization } from '../../../core/gateways/in-memory/in-memory-list-authorization.gateway';
import { InMemoryScanRepository } from '../../../core/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesLinkRepository } from '../../../core/gateways/in-memory/in-memory-series-link-repository.gateway';
import { SystemClock } from '../../../core/gateways/system-clock.gateway';
import { ChangeParseReportsUseCase } from '../../../core/use-cases/change-parse-reports.use-case';
import { ConnectReadingListUseCase } from '../../../core/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from '../../../core/use-cases/disconnect-reading-list.use-case';
import { SendWholeLibraryUseCase } from '../../../core/use-cases/send-whole-library.use-case';
import { StopIgnoringSiteUseCase } from '../../../core/use-cases/stop-ignoring-site.use-case';
import {
  CLOCK,
  LIST_ACCOUNT_REPOSITORY,
  OFFERED_READING_LISTS,
  READING_LIST_SYNC,
  REPORT_SETTINGS_REPOSITORY,
  SCAN_REPOSITORY,
  SERIES_LINK_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
  TRANSACTION_PERFORMER,
} from '../../injection-tokens';
import { ChromeRuntimeReadingListSync } from './gateways/chrome-runtime-reading-list-sync.gateway';
import { InMemoryReadingListSync } from './gateways/in-memory-reading-list-sync.gateway';

const showsDevReadingLists = () =>
  new URLSearchParams(location.search).has('reading-lists');

const inMemoryReadingListSync = () => {
  const accounts = inject(LIST_ACCOUNT_REPOSITORY);
  const links = inject(SERIES_LINK_REPOSITORY);
  return new InMemoryReadingListSync(
    new ConnectReadingListUseCase(
      new Map(
        READING_LISTS.map(({ id }) => [id, new InMemoryListAuthorization()]),
      ),
      accounts,
      links,
      inject(CLOCK),
    ),
    new DisconnectReadingListUseCase(accounts, links),
    new SendWholeLibraryUseCase(accounts),
  );
};

export const ABOUT_PROVIDERS: Provider[] = [
  {
    provide: ChangeParseReportsUseCase,
    useFactory: () =>
      new ChangeParseReportsUseCase(inject(REPORT_SETTINGS_REPOSITORY)),
  },
  {
    provide: StopIgnoringSiteUseCase,
    useFactory: () =>
      new StopIgnoringSiteUseCase(
        inject(SERIES_SUGGESTIONS_REPOSITORY),
        inject(TRANSACTION_PERFORMER),
      ),
  },
  { provide: CLOCK, useFactory: () => new SystemClock() },
  {
    provide: SCAN_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageScanRepository()
        : new InMemoryScanRepository(DEV_SCANS),
  },
  {
    provide: OFFERED_READING_LISTS,
    useFactory: () =>
      environment.production ? CONFIGURED_READING_LISTS : READING_LISTS,
  },
  {
    provide: LIST_ACCOUNT_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageListAccountRepository()
        : new InMemoryListAccountRepository(
            showsDevReadingLists() ? DEV_LIST_ACCOUNTS : undefined,
          ),
  },
  {
    provide: SERIES_LINK_REPOSITORY,
    useFactory: () =>
      environment.production
        ? new ChromeStorageSeriesLinkRepository()
        : new InMemorySeriesLinkRepository(
            showsDevReadingLists() ? { anilist: DEV_ANILIST_LINKS } : {},
          ),
  },
  {
    provide: READING_LIST_SYNC,
    useFactory: () =>
      environment.production
        ? new ChromeRuntimeReadingListSync()
        : inMemoryReadingListSync(),
  },
];
