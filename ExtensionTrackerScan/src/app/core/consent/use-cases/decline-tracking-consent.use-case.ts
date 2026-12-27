import { answerDisclosure, ConsentChoice } from '../domain/tracking-consent';
import { ClockPort } from '../../platform/ports/clock.port';
import { TrackingConsentRepository } from '../ports/tracking-consent-repository.port';

export class DeclineTrackingConsentUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<ConsentChoice> {
    const answer = answerDisclosure('declined', this.clock.now());
    await this.trackingConsent.save(answer);
    return answer.choice;
  }
}
