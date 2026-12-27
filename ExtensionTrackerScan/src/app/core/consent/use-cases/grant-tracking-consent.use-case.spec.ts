import { ReportSettings } from '../domain/report-settings';
import { DISCLOSURE_VERSION } from '../domain/tracking-consent';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryReportSettingsRepository } from '../gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryTrackingConsentRepository } from '../gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { GrantTrackingConsentUseCase } from './grant-tracking-consent.use-case';

describe('GrantTrackingConsentUseCase', () => {
  it('should grant the tracking for the disclosure shown, with its date, when the reader agrees', async () => {
    const { grantTrackingConsent, trackingConsent } = setUp();

    const consent = await grantTrackingConsent.execute({
      sendsParseReports: true,
    });

    expect(consent).toBe('granted');
    expect(await trackingConsent.load()).toBe('granted');
    expect(trackingConsent.answers).toEqual([
      {
        choice: 'granted',
        disclosureVersion: DISCLOSURE_VERSION,
        answeredAt: NOW,
      },
    ]);
  });

  it.each([true, false])(
    'should already know the diagnostics choice when the tracking starts: %s',
    async (sendsParseReports) => {
      const { grantTrackingConsent, trackingConsent, reportSettings } = setUp();
      const settingsWhenGranted: Promise<ReportSettings>[] = [];
      trackingConsent.onChange(() =>
        settingsWhenGranted.push(reportSettings.load()),
      );

      await grantTrackingConsent.execute({ sendsParseReports });

      expect(await Promise.all(settingsWhenGranted)).toEqual([
        { sendsParseReports },
      ]);
    },
  );

  it('should leave the tracking off when the diagnostics choice cannot be saved', async () => {
    const { grantTrackingConsent, trackingConsent } = setUp(
      new FullReportSettingsRepository(),
    );

    await expect(
      grantTrackingConsent.execute({ sendsParseReports: false }),
    ).rejects.toThrow('QUOTA_BYTES quota exceeded');

    expect(await trackingConsent.load()).toBe('not-asked');
  });
});

const NOW = new Date('2026-12-24T09:00:00Z');

class FullReportSettingsRepository extends InMemoryReportSettingsRepository {
  override async save(): Promise<void> {
    throw new Error('QUOTA_BYTES quota exceeded');
  }
}

const setUp = (reportSettings = new InMemoryReportSettingsRepository()) => {
  const trackingConsent = new InMemoryTrackingConsentRepository();
  return {
    trackingConsent,
    reportSettings,
    grantTrackingConsent: new GrantTrackingConsentUseCase(
      trackingConsent,
      reportSettings,
      new FixedClock(NOW),
    ),
  };
};
