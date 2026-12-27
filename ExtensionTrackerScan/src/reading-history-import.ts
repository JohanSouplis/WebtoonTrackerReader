import { TrackingConsentRepository } from './app/core/consent/ports/tracking-consent-repository.port';
import { ImportReadingHistoryUseCase } from './app/core/library/use-cases/import-reading-history.use-case';

const IMPORT_INTERVAL_MS = 3600000;

export const watchReadingHistory = (
  importReadingHistory: ImportReadingHistoryUseCase,
  trackingConsent: TrackingConsentRepository,
): void => {
  let lastImport = Promise.resolve();
  const importAgain = (): Promise<void> => importReadingHistory.execute();
  const queueImport = (): void => {
    lastImport = lastImport.then(importAgain, importAgain);
  };
  trackingConsent.onChange(queueImport);
  queueImport();
  setInterval(queueImport, IMPORT_INTERVAL_MS);
};
