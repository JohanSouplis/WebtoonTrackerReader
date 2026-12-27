import { ReadingList } from '../../../../core/reading-lists/domain/reading-lists';
import { LIST_ACCOUNT_KEY_PREFIX } from '../../../../core/reading-lists/gateways/chrome-storage-list-account-repository.gateway';
import { SCANS_KEY } from '../../../../core/library/gateways/chrome-storage-scan-repository.gateway';
import { SERIES_LINK_KEY_PREFIX } from '../../../../core/reading-lists/gateways/chrome-storage-series-link-repository.gateway';
import { ReadingListMessage } from '../../../../../reading-list-message';
import { ReadingListSyncPort } from '../service/reading-list-sync.port';

const WATCHED_KEYS = [
  LIST_ACCOUNT_KEY_PREFIX,
  SERIES_LINK_KEY_PREFIX,
  SCANS_KEY,
];

const ask = (message: ReadingListMessage): Promise<void> =>
  chrome.runtime.sendMessage(message);

export class ChromeRuntimeReadingListSync implements ReadingListSyncPort {
  connect(list: ReadingList): Promise<void> {
    return ask({ kind: 'connect-reading-list', list });
  }

  disconnect(list: ReadingList): Promise<void> {
    return ask({ kind: 'disconnect-reading-list', list });
  }

  sendWholeLibrary(list: ReadingList): Promise<void> {
    return ask({ kind: 'send-whole-library', list });
  }

  onChange(react: () => void): () => void {
    const reactToWatchedKeys = (changes: object, areaName: string): void => {
      if (
        areaName === 'local' &&
        Object.keys(changes).some((key) =>
          WATCHED_KEYS.some((watched) => key.startsWith(watched)),
        )
      ) {
        react();
      }
    };
    chrome.storage.onChanged.addListener(reactToWatchedKeys);
    return () => chrome.storage.onChanged.removeListener(reactToWatchedKeys);
  }
}
