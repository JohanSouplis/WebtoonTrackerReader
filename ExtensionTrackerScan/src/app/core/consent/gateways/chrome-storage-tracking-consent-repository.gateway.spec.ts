import { answerDisclosure, TrackingConsent } from '../domain/tracking-consent';
import { ChromeStorageTrackingConsentRepository } from './chrome-storage-tracking-consent-repository.gateway';
import {
  FakeChromeStorage,
  installChrome,
} from '../../platform/gateways/fake-chrome.fixture';

describe('ChromeStorageTrackingConsentRepository', () => {
  it.each(['granted', 'declined'] as const)(
    'should give back the answer of the reader when it is %s',
    async (choice) => {
      const { repository, items } = installStorage();

      await repository.save(answerDisclosure(choice, ANSWERED_AT));

      expect(await repository.load()).toBe(choice);
      expect(items['tracking-consent']).toEqual({
        choice,
        disclosureVersion: 2,
        answeredAt: '2026-12-24T09:00:00.000Z',
      });
    },
  );

  it.each`
    reason                            | difference
    ${'the disclosure changed since'} | ${{ disclosureVersion: 1 }}
    ${'the disclosure is unknown'}    | ${{ disclosureVersion: '2' }}
    ${'the choice is unknown'}        | ${{ choice: 'maybe' }}
    ${'the date cannot be read'}      | ${{ answeredAt: 'yesterday' }}
    ${'the date is missing'}          | ${{ answeredAt: undefined }}
  `('should ask again when $reason', async ({ difference }) => {
    const { repository } = installStorage({
      'tracking-consent': { ...GRANTED, ...difference },
    });

    expect(await repository.load()).toBe('not-asked');
  });

  it.each([undefined, null, true, 'granted'])(
    'should ask when the storage holds no answer but %s',
    async (stored) => {
      const { repository } = installStorage({ 'tracking-consent': stored });

      expect(await repository.load()).toBe('not-asked');
    },
  );

  it('should tell each new answer, and that it is gone when the storage is cleared', () => {
    const { repository, change } = installStorage();
    const consents: TrackingConsent[] = [];
    repository.onChange((consent) => consents.push(consent));

    change({ 'tracking-consent': { newValue: GRANTED } }, 'local');
    change({ scans: { newValue: [] } }, 'local');
    change({ 'tracking-consent': { newValue: GRANTED } }, 'sync');
    change({ 'tracking-consent': { oldValue: GRANTED } }, 'local');

    expect(consents).toEqual(['granted', 'not-asked']);
  });

  it('should fail to load when the storage cannot be read', async () => {
    installChrome({
      storage: {
        local: { get: () => Promise.reject(new Error('IO error')) },
      },
    });

    await expect(
      new ChromeStorageTrackingConsentRepository().load(),
    ).rejects.toThrow('IO error');
  });
});

type ChangeListener = (
  changes: Record<string, { oldValue?: unknown; newValue?: unknown }>,
  areaName: string,
) => void;

const ANSWERED_AT = new Date('2026-12-24T09:00:00Z');

const GRANTED = {
  choice: 'granted',
  disclosureVersion: 2,
  answeredAt: '2026-12-24T09:00:00.000Z',
};

const installStorage = (items: Record<string, unknown> = {}) => {
  const listeners: ChangeListener[] = [];
  const local = new FakeChromeStorage(items);
  installChrome({
    storage: {
      local,
      onChanged: {
        addListener: (listener: ChangeListener) => listeners.push(listener),
      },
    },
  });
  const change: ChangeListener = (changes, areaName) =>
    listeners.forEach((listener) => listener(changes, areaName));
  return {
    repository: new ChromeStorageTrackingConsentRepository(),
    items: local.items,
    change,
  };
};
