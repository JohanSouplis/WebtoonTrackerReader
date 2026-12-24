import { TrackingConsent } from '../domain/tracking-consent';
import { InMemoryConsentScreen } from '../gateways/in-memory/in-memory-consent-screen.gateway';
import { InMemoryTrackingConsentRepository } from '../gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { AskForTrackingConsentUseCase } from './ask-for-tracking-consent.use-case';

describe('AskForTrackingConsentUseCase', () => {
  it('should open the consent screen when the reader never answered', async () => {
    expect(await timesOpenedWhen('not-asked')).toBe(1);
  });

  it.each(['granted', 'declined'] as const)(
    'should leave the reader alone when the tracking consent is %s',
    async (consent) => {
      expect(await timesOpenedWhen(consent)).toBe(0);
    },
  );
});

const timesOpenedWhen = async (consent: TrackingConsent): Promise<number> => {
  const consentScreen = new InMemoryConsentScreen();
  await new AskForTrackingConsentUseCase(
    new InMemoryTrackingConsentRepository(consent),
    consentScreen,
  ).execute();
  return consentScreen.timesOpened;
};
