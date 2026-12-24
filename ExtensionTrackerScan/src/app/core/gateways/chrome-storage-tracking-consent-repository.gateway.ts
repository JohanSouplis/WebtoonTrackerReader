import {
  CONSENT_CHOICES,
  ConsentAnswer,
  consentOf,
  TrackingConsent,
} from '../domain/tracking-consent';
import { TrackingConsentRepository } from '../ports/tracking-consent-repository.port';

const TRACKING_CONSENT_KEY = 'tracking-consent';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const answerOf = (stored: unknown): ConsentAnswer | undefined => {
  if (!isRecord(stored)) {
    return undefined;
  }
  const { disclosureVersion, answeredAt } = stored;
  const choice = CONSENT_CHOICES.find((known) => known === stored['choice']);
  const date = new Date(typeof answeredAt === 'string' ? answeredAt : NaN);
  return choice &&
    typeof disclosureVersion === 'number' &&
    !Number.isNaN(date.getTime())
    ? { choice, disclosureVersion, answeredAt: date }
    : undefined;
};

export class ChromeStorageTrackingConsentRepository implements TrackingConsentRepository {
  async load(): Promise<TrackingConsent> {
    const items = await chrome.storage.local.get([TRACKING_CONSENT_KEY]);
    return consentOf(answerOf(items[TRACKING_CONSENT_KEY]));
  }

  async save(answer: ConsentAnswer): Promise<void> {
    await chrome.storage.local.set({
      [TRACKING_CONSENT_KEY]: {
        ...answer,
        answeredAt: answer.answeredAt.toISOString(),
      },
    });
  }

  onChange(react: (consent: TrackingConsent) => void): void {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && TRACKING_CONSENT_KEY in changes) {
        react(consentOf(answerOf(changes[TRACKING_CONSENT_KEY].newValue)));
      }
    });
  }
}
