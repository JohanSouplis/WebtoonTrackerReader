import { ChromeRuntimeReadingListSync } from './chrome-runtime-reading-list-sync.gateway';

describe('ChromeRuntimeReadingListSync', () => {
  it('should ask the service worker to connect, to send the whole library and to disconnect', async () => {
    const { sentMessages } = installFakeChrome();
    const sync = new ChromeRuntimeReadingListSync();

    await sync.connect('anilist');
    await sync.sendWholeLibrary('anilist');
    await sync.disconnect('myanimelist');

    expect(sentMessages).toEqual([
      { kind: 'connect-reading-list', list: 'anilist' },
      { kind: 'send-whole-library', list: 'anilist' },
      { kind: 'disconnect-reading-list', list: 'myanimelist' },
    ]);
  });

  it('should tell when an account, a link or the library changes, until it is stopped', () => {
    const { change } = installFakeChrome();
    const react = jest.fn();

    const stop = new ChromeRuntimeReadingListSync().onChange(react);
    change({ 'list-account:anilist': {} }, 'local');
    change({ 'list-link:anilist:solo leveling': {} }, 'local');
    change({ scans: {} }, 'local');
    expect(react).toHaveBeenCalledTimes(3);

    change({ telemetry: {} }, 'local');
    change({ scans: {} }, 'sync');
    stop();
    change({ scans: {} }, 'local');

    expect(react).toHaveBeenCalledTimes(3);
  });
});

type ChangeListener = (changes: object, areaName: string) => void;

const installFakeChrome = () => {
  const listeners = new Set<ChangeListener>();
  const sentMessages: unknown[] = [];
  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      runtime: {
        sendMessage: async (message: unknown) => {
          sentMessages.push(message);
        },
      },
      storage: {
        onChanged: {
          addListener: (listener: ChangeListener) => listeners.add(listener),
          removeListener: (listener: ChangeListener) =>
            listeners.delete(listener),
        },
      },
    },
  });
  return {
    sentMessages,
    change: (changes: object, areaName: string) =>
      listeners.forEach((listener) => listener(changes, areaName)),
  };
};
