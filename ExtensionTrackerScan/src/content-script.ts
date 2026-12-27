import { errorEventOf } from './app/core/diagnostics/domain/telemetry';
import { TrackingConsent } from './app/core/consent/domain/tracking-consent';
import { ChromeRuntimeTelemetryRecorder } from './app/core/diagnostics/gateways/chrome-runtime-telemetry-recorder.gateway';
import { ChromeStorageTrackingConsentRepository } from './app/core/consent/gateways/chrome-storage-tracking-consent-repository.gateway';
import { readPageSignals } from './page-signals-reader';
import { thrownErrorOf } from './thrown-error';

const FIRST_SEND_DELAY_MS = 5000;
const SETTLE_DELAY_MS = 2000;

const trackingConsent = new ChromeStorageTrackingConsentRepository();

let sentTitle: string | undefined;
let pendingSend: ReturnType<typeof setTimeout> | undefined;

const hasLostItsExtension = (): boolean => chrome.runtime?.id === undefined;

const recordError = (error: unknown): void => {
  if (!hasLostItsExtension()) {
    new ChromeRuntimeTelemetryRecorder().record(
      errorEventOf('content-script', thrownErrorOf(error)),
    );
  }
};

const sendWhenTitleChanged = (): void => {
  if (hasLostItsExtension() || document.title === sentTitle) {
    return;
  }
  sentTitle = document.title;
  try {
    chrome.runtime
      .sendMessage(readPageSignals(document, window.location.href))
      .catch(() => undefined);
  } catch (error) {
    recordError(error);
  }
};

const sendWhenTitleSettles = (): void => {
  clearTimeout(pendingSend);
  pendingSend = setTimeout(sendWhenTitleChanged, SETTLE_DELAY_MS);
};

const titleObserver = new MutationObserver(sendWhenTitleSettles);

const stopTracking = (): void => {
  clearTimeout(pendingSend);
  titleObserver.disconnect();
  sentTitle = undefined;
};

const startTracking = (): void => {
  pendingSend = setTimeout(() => {
    titleObserver.observe(document.head, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    sendWhenTitleChanged();
  }, FIRST_SEND_DELAY_MS);
};

const followConsent = (consent: TrackingConsent): void => {
  stopTracking();
  if (consent === 'granted') {
    startTracking();
  }
};

trackingConsent.onChange(followConsent);
trackingConsent.load().then(followConsent).catch(recordError);
