import {
  ConsentAnswer,
  consentOf,
  TrackingConsent,
} from '../../domain/tracking-consent';
import { TrackingConsentRepository } from '../../ports/tracking-consent-repository.port';

export class InMemoryTrackingConsentRepository implements TrackingConsentRepository {
  readonly answers: ConsentAnswer[] = [];
  private readonly reactions: ((consent: TrackingConsent) => void)[] = [];

  constructor(private consent: TrackingConsent = 'not-asked') {}

  async load(): Promise<TrackingConsent> {
    return this.consent;
  }

  async save(answer: ConsentAnswer): Promise<void> {
    this.answers.push(answer);
    this.consent = consentOf(answer);
    this.reactions.forEach((react) => react(this.consent));
  }

  onChange(react: (consent: TrackingConsent) => void): void {
    this.reactions.push(react);
  }
}
