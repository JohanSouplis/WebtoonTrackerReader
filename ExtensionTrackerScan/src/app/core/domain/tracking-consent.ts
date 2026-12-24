export const CONSENT_CHOICES = ['granted', 'declined'] as const;

export type ConsentChoice = (typeof CONSENT_CHOICES)[number];

export type TrackingConsent = 'not-asked' | ConsentChoice;

export type ConsentAnswer = {
  readonly choice: ConsentChoice;
  readonly disclosureVersion: number;
  readonly answeredAt: Date;
};

export const DISCLOSURE_VERSION = 1;

export const answerDisclosure = (
  choice: ConsentChoice,
  answeredAt: Date,
): ConsentAnswer => ({
  choice,
  disclosureVersion: DISCLOSURE_VERSION,
  answeredAt,
});

export const consentOf = (answer?: ConsentAnswer): TrackingConsent =>
  answer?.disclosureVersion === DISCLOSURE_VERSION
    ? answer.choice
    : 'not-asked';
