import { ReportSettings } from '../domain/report-settings';
import { answerDisclosure, ConsentChoice } from '../domain/tracking-consent';
import { ClockPort } from '../../platform/ports/clock.port';
import { ReportSettingsRepository } from '../ports/report-settings-repository.port';
import { TrackingConsentRepository } from '../ports/tracking-consent-repository.port';

export class GrantTrackingConsentUseCase {
  constructor(
    private readonly trackingConsent: TrackingConsentRepository,
    private readonly reportSettings: ReportSettingsRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(settings: ReportSettings): Promise<ConsentChoice> {
    await this.reportSettings.save(settings);
    const answer = answerDisclosure('granted', this.clock.now());
    await this.trackingConsent.save(answer);
    return answer.choice;
  }
}
