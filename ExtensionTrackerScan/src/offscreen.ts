import { errorEventOf } from './app/core/diagnostics/domain/telemetry';
import { ChromeRuntimeTelemetryRecorder } from './app/core/diagnostics/gateways/chrome-runtime-telemetry-recorder.gateway';
import { ReadPageMessage } from './app/core/page-recognition/gateways/chrome-offscreen-page-reader.gateway';
import { readPageSignals } from './page-signals-reader';
import { thrownErrorOf } from './thrown-error';

const telemetry = new ChromeRuntimeTelemetryRecorder();

const recordError = (reason: unknown): void =>
  telemetry.record(errorEventOf('offscreen', thrownErrorOf(reason)));

self.addEventListener('error', (event) =>
  recordError(event.error ?? event.message),
);
self.addEventListener('unhandledrejection', (event) =>
  recordError(event.reason),
);

const isReadPageMessage = (message: unknown): message is ReadPageMessage =>
  typeof message === 'object' &&
  message !== null &&
  'kind' in message &&
  message.kind === 'read-page' &&
  'url' in message &&
  typeof message.url === 'string';

const readPage = async (url: string) => {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    return undefined;
  }
  const page = new DOMParser().parseFromString(
    await response.text(),
    'text/html',
  );
  return readPageSignals(page, response.url);
};

chrome.runtime.onMessage.addListener(
  (message: unknown, _sender, sendResponse) => {
    if (!isReadPageMessage(message)) {
      return false;
    }
    readPage(message.url).then(sendResponse, () => sendResponse(undefined));
    return true;
  },
);
