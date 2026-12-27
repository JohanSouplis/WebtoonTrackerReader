import { screen } from '@testing-library/angular';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemoryWatchSettingsRepository } from '../../../../../../core/new-chapters/gateways/in-memory/in-memory-watch-settings-repository.gateway';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import { InMemoryNotificationPermission } from '../../../gateways/in-memory-notification-permission.gateway';
import userEvent from '@testing-library/user-event';
import { renderPage } from '../scan-list/scan-list.page.fixture';

describe('NewChapterSettingsPage', () => {
  it('should check favorites once a day when the reader chooses it', async () => {
    const settingsRepository = new InMemoryWatchSettingsRepository();
    await renderPage(
      new InMemoryScanRepository([aScan({ title: 'Solo Leveling' })]),
      { settingsRepository },
    );

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Checks every 6 hours · Alerts off',
      }),
    );
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'Once a day' }),
    );

    expect(
      await screen.findByRole('button', {
        name: 'Checks once a day · Alerts off',
      }),
    ).toBeInTheDocument();
    expect(await settingsRepository.load()).toEqual({ checkEvery: '24h' });
  });

  it('should turn alerts on only when the browser grants them, and explain a refusal', async () => {
    const notificationPermission = new InMemoryNotificationPermission(
      false,
      false,
    );
    await renderPage(
      new InMemoryScanRepository([aScan({ title: 'Solo Leveling' })]),
      { notificationPermission },
    );

    await userEvent.click(
      await screen.findByRole('button', { name: /^Checks / }),
    );
    await userEvent.click(
      screen.getByRole('menuitemcheckbox', { name: 'Desktop alerts' }),
    );
    await userEvent.click(screen.getByRole('button', { name: /^Checks / }));

    expect(
      screen.getByRole('menuitemcheckbox', { name: 'Desktop alerts' }),
    ).toHaveAttribute('aria-checked', 'false');
    expect(await notificationPermission.isGranted()).toBe(false);
    expect(
      await screen.findByText(/^Chrome didn't allow notifications/),
    ).toBeInTheDocument();
  });
});
