import { ConsentAnswer, TrackingConsent } from '../domain/tracking-consent';

export interface TrackingConsentRepository {
  load(): Promise<TrackingConsent>;
  save(answer: ConsentAnswer): Promise<void>;
  onChange(react: (consent: TrackingConsent) => void): void;
}
