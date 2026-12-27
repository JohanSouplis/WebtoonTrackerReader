import { expect, Extension, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

const READ_AFTER_MS = 5000;

const POPUP_READY_MS = 2500;

const storeLibrary = (
  extension: Extension,
  scans: readonly { readonly title: string; readonly aliases?: string[] }[],
): Promise<void> =>
  extension.worker.evaluate(
    (stored) => chrome.storage.local.set({ scans: stored }),
    scans.map((scan) => ({
      chapter: '106',
      url: 'https://akazascans.org/ill-retire-after-saving-the-world-chapter-106/',
      whenWasItRead: 'Wed Oct 14 2026 20:15:00 GMT+0200 (CEST)',
      isFavorite: true,
      ...scan,
    })),
  );

test('undoing a deletion brings back one row under the reader’s title when the series was read meanwhile', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  await storeLibrary(extension, [
    { title: 'Retired Hero', aliases: [`${capture.seriesTitle}`] },
  ]);
  const popup = await extension.agreeToTracking();
  await expect(row(popup, 'Retired Hero')).toBeVisible();

  const page = await extension.read(capture.finalUrl);
  await page.waitForTimeout(READ_AFTER_MS - POPUP_READY_MS);
  await row(popup, 'Retired Hero')
    .getByRole('button', { name: 'Delete Retired Hero' })
    .click();
  await expect
    .poll(async () => (await extension.library()).map(({ title }) => title))
    .toEqual([capture.seriesTitle]);
  await popup.getByRole('button', { name: 'Undo' }).click();

  await expect(row(popup, 'Retired Hero').getByText('Ch. 107')).toBeVisible();
  await extension.prove('deletion-undone', popup);
  expect(await extension.library()).toEqual([
    expect.objectContaining({
      title: 'Retired Hero',
      chapter: '107',
      isFavorite: true,
    }),
  ]);
});

test('renaming a series to the title of another one offers to merge them', async ({
  extension,
}) => {
  await storeLibrary(extension, [
    { title: 'Nano Machines' },
    { title: 'Nanomachine' },
  ]);
  const popup = await extension.agreeToTracking();

  await row(popup, 'Nano Machines')
    .getByRole('button', { name: 'More actions for Nano Machines' })
    .click();
  await popup.getByRole('menuitem', { name: 'Rename' }).click();
  await popup
    .getByRole('textbox', { name: /title/i })
    .last()
    .fill('Nano Machine');
  await popup.getByRole('button', { name: 'Save' }).click();

  await expect(
    popup.getByText('“Nanomachine” is already in your library'),
  ).toBeVisible();
  await extension.prove('rename-refused', popup);
  await popup.getByRole('button', { name: 'Merge' }).click();
  await expect
    .poll(async () => (await extension.library()).map(({ title }) => title))
    .toEqual(['Nanomachine']);
  await extension.prove('merged', popup);
});
