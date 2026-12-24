import { TrackingConsentRepository } from './app/core/ports/tracking-consent-repository.port';
import { ImportReadingHistoryUseCase } from './app/core/use-cases/import-reading-history.use-case';
import { LibraryWriteQueue } from './library-write-queue';

const IMPORT_INTERVAL_MS = 3600000;

export const watchReadingHistory = (
  importReadingHistory: ImportReadingHistoryUseCase,
  trackingConsent: TrackingConsentRepository,
  libraryWrites: LibraryWriteQueue,
): void => {
  const queueImport = (): void => {
    void libraryWrites.add(() => importReadingHistory.execute());
  };
  trackingConsent.onChange(queueImport);
  queueImport();
  setInterval(queueImport, IMPORT_INTERVAL_MS);
};
