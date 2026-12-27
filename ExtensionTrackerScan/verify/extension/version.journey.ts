import { expect, test } from './extension';

const STORE_VERSION = '1.4.1';

test('about names the version sent to the store', async ({ extension }) => {
  const popup = await extension.agreeToTracking();

  await popup.getByRole('button', { name: 'About' }).click();

  const version = popup.getByText(`Scan Tracker · version ${STORE_VERSION}`);
  await version.scrollIntoViewIfNeeded();
  await expect(version).toBeVisible();
  await extension.prove('version-in-about', popup);
});
