import { container } from './app/core/container';
import { ChromeStorageListAccountRepository } from './app/core/gateways/chrome-storage-list-account-repository.gateway';
import { ChromeStorageTrackingConsentRepository } from './app/core/gateways/chrome-storage-tracking-consent-repository.gateway';
import { AskForTrackingConsentUseCase } from './app/core/use-cases/ask-for-tracking-consent.use-case';
import { BackfillCoversUseCase } from './app/core/use-cases/backfill-covers.use-case';
import { CheckNewChaptersUseCase } from './app/core/use-cases/check-new-chapters.use-case';
import { ConnectReadingListUseCase } from './app/core/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from './app/core/use-cases/disconnect-reading-list.use-case';
import { ImportReadingHistoryUseCase } from './app/core/use-cases/import-reading-history.use-case';
import { RecordCoverUseCase } from './app/core/use-cases/record-cover.use-case';
import { RecordFirstUseUseCase } from './app/core/use-cases/record-first-use.use-case';
import { RecordTelemetryUseCase } from './app/core/use-cases/record-telemetry.use-case';
import { RecordVisitedPageUseCase } from './app/core/use-cases/record-visited-page.use-case';
import { SendDailyDigestUseCase } from './app/core/use-cases/send-daily-digest.use-case';
import { SendWholeLibraryUseCase } from './app/core/use-cases/send-whole-library.use-case';
import { ShowNewChapterCountUseCase } from './app/core/use-cases/show-new-chapter-count.use-case';
import { SyncReadingListsUseCase } from './app/core/use-cases/sync-reading-lists.use-case';
import { parseCoverBackfillMessage } from './cover-backfill-message';
import { LibraryWriteQueue } from './library-write-queue';
import { watchNewChapters } from './new-chapters-alarm';
import { parsePageSignals } from './page-signals-message';
import { watchReadingHistory } from './reading-history-import';
import { watchReadingLists } from './reading-list-sync';
import { watchTelemetry } from './telemetry-alarm';

watchTelemetry(
  container.get(RecordTelemetryUseCase),
  container.get(SendDailyDigestUseCase),
);

const libraryWrites = new LibraryWriteQueue();
const recordVisitedPage = container.get(RecordVisitedPageUseCase);
const recordCover = container.get(RecordCoverUseCase);
const backfillCovers = container.get(BackfillCoversUseCase);

chrome.runtime.onMessage.addListener(
  (message: unknown, _sender, sendResponse) => {
    const page = parsePageSignals(message);
    if (page) {
      void libraryWrites
        .add(() => recordVisitedPage.execute(page))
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
  libraryWrites,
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
