import { answerDisclosure } from './app/core/consent/domain/tracking-consent';
import { ChromeStorageTrackingConsentRepository } from './app/core/consent/gateways/chrome-storage-tracking-consent-repository.gateway';
import { installChrome } from './app/core/platform/gateways/fake-chrome.fixture';

describe('content script', () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([undefined, 'declined'] as const)(
    'should read and send nothing of the page when the answer of the reader is %s',
    async (choice) => {
      const { sentTitles, titleRead, spend } = await openChapter(choice);

      document.title = 'Solo Leveling Chapter 13';
      await spend(60000);

      expect(titleRead).not.toHaveBeenCalled();
      expect(sentTitles()).toEqual([]);
    },
  );

  it('should send the page, and again when its title changes, when the tracking is granted', async () => {
    const { sentTitles, spend } = await openChapter('granted');
    await spend(5000);

    document.title = 'Solo Leveling Chapter 13';
    await spend(2000);

    expect(sentTitles()).toEqual([
      'Solo Leveling Chapter 12',
      'Solo Leveling Chapter 13',
    ]);
  });

  it('should send the page already open when the reader agrees later', async () => {
    const { sentTitles, answer, spend } = await openChapter(undefined);
    await spend(60000);

    await answer('granted');
    await spend(5000);

    expect(sentTitles()).toEqual(['Solo Leveling Chapter 12']);
  });

  it('should send nothing more when the reader stops the tracking', async () => {
    const { sentTitles, answer, spend } = await openChapter('granted');
    await spend(5000);
    document.title = 'Solo Leveling Chapter 13';
    await spend(1000);

    await answer('declined');
    document.title = 'Solo Leveling Chapter 14';
    await spend(60000);

    expect(sentTitles()).toEqual(['Solo Leveling Chapter 12']);
  });

  it('should send nothing and raise no error when the extension was updated since the page opened', async () => {
    const { sentTitles, invalidate, spend } = await openChapter('granted');
    await spend(5000);

    invalidate();
    document.title = 'Solo Leveling Chapter 13';

    await expect(spend(60000)).resolves.toBeUndefined();
    expect(sentTitles()).toEqual(['Solo Leveling Chapter 12']);
  });

  it('should send nothing when the answer of the reader cannot be read', async () => {
    const { sentTitles, spend } = await openChapter('granted', {
      isStorageBroken: true,
    });

    await spend(60000);

    expect(sentTitles()).toEqual([]);
  });
});

type ChangeListener = (changes: object, areaName: string) => void;

const ANSWERED_AT = new Date('2026-12-24T09:00:00Z');

class ObservedStorage {
  readonly listeners: ChangeListener[] = [];
  isBroken = false;
  private readonly items: Record<string, unknown> = {};

  async get([key]: readonly string[]): Promise<Record<string, unknown>> {
    if (this.isBroken) {
      throw new Error('IO error');
    }
    return { [key]: this.items[key] };
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.items, items);
    const changes = Object.fromEntries(
      Object.entries(items).map(([key, newValue]) => [key, { newValue }]),
    );
    this.listeners.forEach((listener) => listener(changes, 'local'));
  }
}

const isPage = (message: object): message is { pageTitle: string } =>
  'pageTitle' in message;

const openChapter = async (
  choice: 'granted' | 'declined' | undefined,
  { isStorageBroken = false }: { isStorageBroken?: boolean } = {},
) => {
  const storage = new ObservedStorage();
  const messages: object[] = [];
  const runtime = {
    id: 'scan-tracker',
    sendMessage: async (message: object): Promise<void> => {
      messages.push(message);
    },
  };
  const chrome: { runtime?: typeof runtime; storage: object } = {
    runtime,
    storage: {
      local: storage,
      onChanged: {
        addListener: (listener: ChangeListener) =>
          storage.listeners.push(listener),
      },
    },
  };
  installChrome(chrome);
  const answer = (answered: 'granted' | 'declined'): Promise<void> =>
    new ChromeStorageTrackingConsentRepository().save(
      answerDisclosure(answered, ANSWERED_AT),
    );
  if (choice) {
    await answer(choice);
  }
  storage.isBroken = isStorageBroken;
  document.documentElement.innerHTML =
    '<head><title>Solo Leveling Chapter 12</title></head><body></body>';
  Object.defineProperty(HTMLElement.prototype, 'innerText', {
    configurable: true,
    get(this: HTMLElement) {
      return this.textContent;
    },
  });
  const titleRead = jest.spyOn(Document.prototype, 'title', 'get');
  await jest.isolateModulesAsync(async () => {
    await import('./content-script');
  });
  await jest.advanceTimersByTimeAsync(0);
  return {
    titleRead,
    answer,
    invalidate: () => {
      delete chrome.runtime;
    },
    spend: async (ms: number): Promise<void> => {
      await jest.advanceTimersByTimeAsync(ms);
    },
    sentTitles: () => messages.filter(isPage).map(({ pageTitle }) => pageTitle),
  };
};
