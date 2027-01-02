import { expect, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

const CONTENT_SCRIPT_DELAY_MS = 6000;

const SAVE_HELD_MS = 3000;

const CHAPTER_HOSTS = [
  'akazascans.org',
  'asurascans.com',
  'manhuaplus.com',
  'www.webtoons.com',
  'comic.naver.com',
  'shonenjumpplus.com',
  'sushiscan.net',
  'lelscans.net',
  'lector-mangas.lat',
  'mangalivre.to',
];

const OTHER_HOSTS = [
  'www.royalroad.com',
  'en.wikipedia.org',
  'myanimelist.net',
  'www.crunchyroll.com',
];

test('nothing is stored or sent before the reader agrees', async ({
  extension,
}) => {
  const page = await extension.read(
    capturedPageOf('akazascans.org').capture.finalUrl,
  );
  await page.waitForTimeout(CONTENT_SCRIPT_DELAY_MS);

  const popup = await extension.openPopup();
  await expect(
    popup.getByRole('button', { name: 'Agree and start tracking' }),
  ).toBeVisible();
  await extension.prove('consent-asked', popup);
  expect(await extension.library()).toEqual([]);
  expect(extension.requests).toEqual([]);
});

test('chapters opened at the same time on real sites all reach the library', async ({
  extension,
}) => {
  const popup = await extension.agreeToTracking();
  const pages = CHAPTER_HOSTS.map(capturedPageOf);

  await Promise.all(
    pages.map(({ capture }) => extension.read(capture.finalUrl)),
  );

  await expect
    .poll(async () => (await extension.library()).length)
    .toBe(pages.length);
  const library = await extension.library();
  for (const { capture, expected } of pages) {
    const scan = library.find(({ url }) => url === capture.finalUrl);
    expect.soft(expected, capture.host).toEqual({
      kind: 'reading',
      titles: expect.arrayContaining([scan?.title]),
      chapters: expect.arrayContaining([Number(scan?.chapter)]),
    });
  }
  await popup.reload();
  await expect(
    popup.getByRole('list', { name: 'Library' }).getByRole('listitem'),
  ).toHaveCount(pages.length);
  await extension.prove('library', popup);
});

test('pages that are not chapters stay out of the library', async ({
  extension,
}) => {
  const popup = await extension.agreeToTracking();
  const pages = await Promise.all(
    OTHER_HOSTS.map((host) =>
      extension.read(capturedPageOf(host).capture.finalUrl),
    ),
  );
  await pages[0].waitForTimeout(CONTENT_SCRIPT_DELAY_MS);

  await popup.reload();
  await expect(
    popup.getByRole('heading', { name: 'No series yet' }),
  ).toBeVisible();
  await extension.prove('empty-library', popup);
  expect(await extension.library()).toEqual([]);
  expect(await extension.stored('series-suggestions')).toEqual(
    expect.objectContaining({ pending: [] }),
  );
});

test('the page of a webtoon series is not reported as an unreadable chapter', async ({
  extension,
}) => {
  const seriesPage =
    'https://www.webtoons.com/th/fantasy/absolute-regression/list?title_no=7986';
  await extension.context.route(seriesPage, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><title>ย้อนชะตาล่าข้ามภพ | WEBTOON</title>',
    }),
  );
  const popup = await extension.agreeToTracking();

  const page = await extension.read(seriesPage);
  await page.waitForTimeout(CONTENT_SCRIPT_DELAY_MS);

  expect(extension.relayed).toEqual([]);
  expect(await extension.library()).toEqual([]);
  await popup.reload();
  await expect(
    popup.getByRole('heading', { name: 'No series yet' }),
  ).toBeVisible();
  await extension.prove('series-page-not-reported', popup);
});

test('stop tracking stops reading the pages already open and the next ones', async ({
  extension,
}) => {
  const popup = await extension.agreeToTracking();
  await popup.getByRole('button', { name: 'About' }).click();
  await popup.getByRole('button', { name: 'Stop tracking' }).click();
  await expect(
    popup.getByRole('region', { name: 'Tracking is off.' }),
  ).toBeVisible();
  const page = await extension.read(
    capturedPageOf('akazascans.org').capture.finalUrl,
  );
  await page.waitForTimeout(CONTENT_SCRIPT_DELAY_MS);

  await extension.prove('tracking-off', popup);
  expect(await extension.library()).toEqual([]);
});

test('a library stored by version 1.2.1 survives the update', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  await extension.worker.evaluate(
    (scans) => chrome.storage.local.set({ scans }),
    [
      {
        title: capture.seriesTitle,
        chapter: '106',
        url: 'https://akazascans.org/ill-retire-after-saving-the-world-chapter-106/',
        whenWasItRead: 'Wed Oct 14 2026 20:15:00 GMT+0200 (CEST)',
        isFavorite: true,
        rating: 8,
      },
    ],
  );
  const popup = await extension.agreeToTracking();
  await expect(
    row(popup, `${capture.seriesTitle}`).getByText('Ch. 106'),
  ).toBeVisible();
  await extension.prove('library-of-1-2-1', popup);

  await extension.read(capture.finalUrl);

  await expect
    .poll(() => extension.library())
    .toEqual([
      expect.objectContaining({
        title: capture.seriesTitle,
        chapter: '107',
        isFavorite: true,
        rating: 8,
      }),
    ]);
  await popup.reload();
  await expect(
    row(popup, `${capture.seriesTitle}`).getByText('Ch. 107'),
  ).toBeVisible();
  await extension.prove('chapter-advanced', popup);
});

test('following a series while its next chapter is recorded keeps both', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  await extension.worker.evaluate(
    (scans) => chrome.storage.local.set({ scans }),
    [
      {
        title: capture.seriesTitle,
        chapter: '106',
        url: 'https://akazascans.org/ill-retire-after-saving-the-world-chapter-106/',
        whenWasItRead: 'Wed Oct 14 2026 20:15:00 GMT+0200 (CEST)',
        isFavorite: false,
      },
    ],
  );
  const popup = await extension.agreeToTracking();
  const scan = row(popup, `${capture.seriesTitle}`);
  await expect(scan.getByText('Ch. 106')).toBeVisible();
  await extension.holdNextLibrarySave(SAVE_HELD_MS);

  await extension.read(capture.finalUrl);
  await expect.poll(() => extension.isHoldingLibrarySave()).toBe(true);
  await scan.getByRole('button', { name: /^Follow/ }).click();
  expect(await extension.isHoldingLibrarySave()).toBe(true);

  await expect.poll(() => extension.isHoldingLibrarySave()).toBe(false);
  await expect
    .poll(() => extension.library())
    .toEqual([expect.objectContaining({ chapter: '107', isFavorite: true })]);
  await popup.reload();
  await expect(scan.getByText('Ch. 107')).toBeVisible();
  await extension.prove('followed-while-recording', popup);
});

test('a damaged row does not hide the rest of the library', async ({
  extension,
}) => {
  const stored = {
    chapter: '106',
    url: 'https://akazascans.org/ill-retire-after-saving-the-world-chapter-106/',
    whenWasItRead: 'Wed Oct 14 2026 20:15:00 GMT+0200 (CEST)',
    isFavorite: true,
  };
  await extension.worker.evaluate(
    (scans) => chrome.storage.local.set({ scans }),
    [
      { ...stored, title: 'Solo Leveling', rating: 8 },
      { ...stored, title: 'Nano Machine', rating: 0 },
      stored,
    ],
  );

  const popup = await extension.agreeToTracking();

  await expect(row(popup, 'Solo Leveling')).toBeVisible();
  await expect(row(popup, 'Nano Machine')).toBeVisible();
  await expect(
    popup.getByRole('list', { name: 'Library' }).getByRole('listitem'),
  ).toHaveCount(2);
  await extension.prove('damaged-row', popup);
});
