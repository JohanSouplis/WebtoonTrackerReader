import { container } from './app/core/container';
import { ChromeStorageListAccountRepository } from './app/core/reading-lists/gateways/chrome-storage-list-account-repository.gateway';
import { ChromeStorageTrackingConsentRepository } from './app/core/consent/gateways/chrome-storage-tracking-consent-repository.gateway';
import { AskForTrackingConsentUseCase } from './app/core/consent/use-cases/ask-for-tracking-consent.use-case';
import { BackfillCoversUseCase } from './app/core/covers/use-cases/backfill-covers.use-case';
import { CheckNewChaptersUseCase } from './app/core/new-chapters/use-cases/check-new-chapters.use-case';
import { ConnectReadingListUseCase } from './app/core/reading-lists/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from './app/core/reading-lists/use-cases/disconnect-reading-list.use-case';
import { ImportReadingHistoryUseCase } from './app/core/library/use-cases/import-reading-history.use-case';
import { RecordCoverUseCase } from './app/core/covers/use-cases/record-cover.use-case';
import { RecordFirstUseUseCase } from './app/core/store-rating/use-cases/record-first-use.use-case';
import { RecordTelemetryUseCase } from './app/core/diagnostics/use-cases/record-telemetry.use-case';
import { RecordVisitedPageUseCase } from './app/core/library/use-cases/record-visited-page.use-case';
import { SendDailyDigestUseCase } from './app/core/diagnostics/use-cases/send-daily-digest.use-case';
import { SendWholeLibraryUseCase } from './app/core/reading-lists/use-cases/send-whole-library.use-case';
import { ShowNewChapterCountUseCase } from './app/core/new-chapters/use-cases/show-new-chapter-count.use-case';
import { SyncReadingListsUseCase } from './app/core/reading-lists/use-cases/sync-reading-lists.use-case';
import { parseCoverBackfillMessage } from './cover-backfill-message';
import { watchNewChapters } from './new-chapters-alarm';
import { parsePageSignals } from './page-signals-message';
import { watchReadingHistory } from './reading-history-import';
import { watchReadingLists } from './reading-list-sync';
import { watchTelemetry } from './telemetry-alarm';

watchTelemetry(
  container.get(RecordTelemetryUseCase),
  container.get(SendDailyDigestUseCase),
);

const recordVisitedPage = container.get(RecordVisitedPageUseCase);
const recordCover = container.get(RecordCoverUseCase);
const backfillCovers = container.get(BackfillCoversUseCase);

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    const page = parsePageSignals(message);
    if (page) {
      void recordVisitedPage
        .execute({
          ...page,
          isEmbedded: sender.frameId !== 0,
          isIncognito: sender.tab?.incognito,
        })
        .then(() => recordCover.execute(page));
      return false;
    }
    const titles = parseCoverBackfillMessage(message);
    if (titles) {
      void backfillCovers.execute(titles).finally(() => sendResponse());
      return true;
    }
    return false;
  },
);

chrome.runtime.onInstalled.addListener(({ reason }) => {
  const { INSTALL, UPDATE } = chrome.runtime.OnInstalledReason;
  if (reason === INSTALL) {
    void container.get(RecordFirstUseUseCase).execute();
  }
  if (reason === INSTALL || reason === UPDATE) {
    void container.get(AskForTrackingConsentUseCase).execute();
  }
});

watchReadingHistory(
  container.get(ImportReadingHistoryUseCase),
  new ChromeStorageTrackingConsentRepository(),
);
watchNewChapters(
  container.get(CheckNewChaptersUseCase),
  container.get(ShowNewChapterCountUseCase),
);
watchReadingLists(
  {
    'connect-reading-list': container.get(ConnectReadingListUseCase),
    'disconnect-reading-list': container.get(DisconnectReadingListUseCase),
    'send-whole-library': container.get(SendWholeLibraryUseCase),
  },
  container.get(SyncReadingListsUseCase),
  new ChromeStorageListAccountRepository(),
);
