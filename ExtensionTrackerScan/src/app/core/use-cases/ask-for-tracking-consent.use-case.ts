import { ConsentScreenPort } from '../ports/consent-screen.port';
import { TrackingConsentRepository } from '../ports/tracking-consent-repository.port';

export class AskForTrackingConsentUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly consentScreen: ConsentScreenPort,
  ) {}

  async execute(): Promise<void> {
    if ((await this.trackingConsent.load()) === 'not-asked') {
      await this.consentScreen.open();
    }
  }
}
