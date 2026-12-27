import { DISCLOSURE_VERSION } from '../domain/tracking-consent';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryTrackingConsentRepository } from '../gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { DeclineTrackingConsentUseCase } from './decline-tracking-consent.use-case';

describe('DeclineTrackingConsentUseCase', () => {
  it.each(['not-asked', 'granted'] as const)(
    'should keep the tracking off, with the date of the answer, when the reader refuses a tracking that was %s',
    async (before) => {
      const trackingConsent = new InMemoryTrackingConsentRepository(before);
      const now = new Date('2026-12-24T09:00:00Z');

      const consent = await new DeclineTrackingConsentUseCase(
        trackingConsent,
        new FixedClock(now),
      ).execute();

      expect(consent).toBe('declined');
      expect(await trackingConsent.load()).toBe('declined');
      expect(trackingConsent.answers).toEqual([
        {
          choice: 'declined',
          disclosureVersion: DISCLOSURE_VERSION,
          answeredAt: now,
        },
      ]);
    },
  );
});
