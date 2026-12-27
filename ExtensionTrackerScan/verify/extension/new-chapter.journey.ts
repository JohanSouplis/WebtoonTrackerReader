import { expect, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

test('a followed series shows its new chapter until the reader reads it', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  const title = `${capture.seriesTitle}`;
  await extension.agreeToTracking();
  await extension.read(capture.finalUrl);
  await expect.poll(async () => (await extension.library()).length).toBe(1);

  const popup = await extension.openPopup();
  await row(popup, title)
    .getByRole('button', { name: `Follow ${title}` })
    .click();
  await expect
    .poll(async () => (await extension.library())[0].isFavorite)
    .toBe(true);
  await extension.ringAlarm('check-new-chapters');

  await expect.poll(() => extension.badge()).toBe('1');
  await popup.reload();
  const newChapter = row(popup, title).getByRole('link', {
    name: 'New · Ch. 108',
  });
  await expect(newChapter).toBeVisible();
  await extension.prove('new-chapter', popup);
  expect(extension.requests).toContain(
    'GET https://akazascans.org/ill-retire-after-saving-the-world-chapter-108/',
  );

  const opened = extension.context.waitForEvent('page');
  await newChapter.click();
  await expect(await opened).toHaveURL(/chapter-108\/$/);

  await expect
    .poll(async () => (await extension.library())[0].chapter)
    .toBe('108');
  await expect.poll(() => extension.badge()).toBe('');
  await popup.reload();
  await expect(row(popup, title).getByText('Ch. 108')).toBeVisible();
  await extension.prove('chapter-read', popup);
});
