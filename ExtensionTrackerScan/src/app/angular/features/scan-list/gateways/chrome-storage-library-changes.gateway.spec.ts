import { ChromeStorageLibraryChanges } from './chrome-storage-library-changes.gateway';

describe('ChromeStorageLibraryChanges', () => {
  it('should tell when the scans or the series to confirm are saved, until it is stopped', () => {
    const change = installFakeStorage();
    const react = jest.fn();

    const stop = new ChromeStorageLibraryChanges().onChange(react);
    change({ scans: {} }, 'local');
    change({ 'series-suggestions': {} }, 'local');
    change({ telemetry: {} }, 'local');
    change({ scans: {} }, 'sync');
    stop();
    change({ scans: {} }, 'local');

    expect(react).toHaveBeenCalledTimes(2);
  });
});

type ChangeListener = (changes: object, areaName: string) => void;

const installFakeStorage = (): ChangeListener => {
  const listeners = new Set<ChangeListener>();
  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      storage: {
        onChanged: {
          addListener: (listener: ChangeListener) => listeners.add(listener),
          removeListener: (listener: ChangeListener) =>
            listeners.delete(listener),
        },
      },
    },
  });
  return (changes, areaName) =>
    listeners.forEach((listener) => listener(changes, areaName));
};
