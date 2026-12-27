import { SCANS_KEY } from '../../../../core/library/gateways/chrome-storage-scan-repository.gateway';
import { SERIES_SUGGESTIONS_KEY } from '../../../../core/library/gateways/chrome-storage-series-suggestions-repository.gateway';
import { LibraryChangesPort } from '../service/library-changes.port';

export class ChromeStorageLibraryChanges implements LibraryChangesPort {
  onChange(react: () => void): () => void {
    const reactToLibrary = (changes: object, areaName: string): void => {
      if (
        areaName === 'local' &&
        (SCANS_KEY in changes || SERIES_SUGGESTIONS_KEY in changes)
      ) {
        react();
      }
    };
    chrome.storage.onChanged.addListener(reactToLibrary);
    return () => chrome.storage.onChanged.removeListener(reactToLibrary);
  }
}
