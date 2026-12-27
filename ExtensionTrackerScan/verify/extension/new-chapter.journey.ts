import { Page } from '@playwright/test';
import { expect, Extension, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

const TITLE = `${capturedPageOf('akazascans.org').capture.seriesTitle}`;
const NEXT_CHAPTER =
  'https://akazascans.org/ill-retire-after-saving-the-world-chapter-108/';
const LONGER_THAN_REQUEST_SPACING_MS = 8000;

const followASeries = async (extension: Extension): Promise<Page> => {
  await extension.agreeToTracking();
  await extension.read(capturedPageOf('akazascans.org').capture.finalUrl);
  await expect.poll(async () => (await extension.library()).length).toBe(1);
  const popup = await extension.openPopup();
  await row(popup, TITLE)
    .getByRole('button', { name: `Follow ${TITLE}` })
    .click();
  await expect
    .poll(async () => (await extension.library())[0].isFavorite)
    .toBe(true);
  return popup;
};

test('a followed series shows its new chapter until the reader reads it', async ({
  extension,
}) => {
  const popup = await followASeries(extension);
  await extension.ringAlarm('check-new-chapters');

  await expect.poll(() => extension.badge()).toBe('1');
  await popup.reload();
  const newChapter = row(popup, TITLE).getByRole('link', {
    name: 'New · Ch. 108',
  });
  await expect(newChapter).toBeVisible();
  await extension.prove('new-chapter', popup);
  expect(extension.requests).toContain(`GET ${NEXT_CHAPTER}`);

  const opened = extension.context.waitForEvent('page');
  await newChapter.click();
  await expect(await opened).toHaveURL(/chapter-108\/$/);

  await expect
    .poll(async () => (await extension.library())[0].chapter)
    .toBe('108');
  await expect.poll(() => extension.badge()).toBe('');
  await popup.reload();
  await expect(row(popup, TITLE).getByText('Ch. 108')).toBeVisible();
  await extension.prove('chapter-read', popup);
});

test('stop tracking during a check ends it, and nothing it read is kept', async ({
  extension,
}) => {
  const popup = await followASeries(extension);
  const answer = extension.holdAnswer(NEXT_CHAPTER);
  await extension.ringAlarm('check-new-chapters');
  await expect.poll(() => extension.requests).toContain(`GET ${NEXT_CHAPTER}`);

  await popup.getByRole('button', { name: 'About' }).click();
  await popup.getByRole('button', { name: 'Stop tracking' }).click();
  await expect(
    popup.getByRole('region', { name: 'Tracking is off.' }),
  ).toBeVisible();
  const asked = [...extension.requests];
  answer();
  await popup.waitForTimeout(LONGER_THAN_REQUEST_SPACING_MS);

  expect(extension.requests).toEqual(asked);
  expect(await extension.watchedTitles()).toEqual([]);
  expect(await extension.badge()).toBe('');
  await extension.prove('stopped-during-a-check', popup);
});

test('a series deleted during a check leaves nothing behind', async ({
  extension,
}) => {
  const popup = await followASeries(extension);
  const answer = extension.holdAnswer(NEXT_CHAPTER);
  await extension.ringAlarm('check-new-chapters');
  await expect.poll(() => extension.requests).toContain(`GET ${NEXT_CHAPTER}`);

  await row(popup, TITLE).hover();
  await row(popup, TITLE)
    .getByRole('button', { name: `Delete ${TITLE}` })
    .click();
  await expect.poll(() => extension.library()).toEqual([]);
  answer();
  await expect
    .poll(async () => JSON.stringify(await extension.stored('telemetry')))
    .toContain('chapter-check');

  expect(await extension.watchedTitles()).toEqual([]);
  expect(await extension.badge()).toBe('');
  await extension.prove('deleted-during-a-check', popup);
});
