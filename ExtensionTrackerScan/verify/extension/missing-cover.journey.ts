import { expect, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

const PAST_DAY = '2026-01-01';

test('covers that are not found send the names of the sites only', async ({
  extension,
}) => {
  const { capture: stored } = capturedPageOf('manhuaplus.com');
  const { capture: read } = capturedPageOf('asurascans.com');
  await extension.agreeToTracking();
  await extension.closeItsPages();
  await extension.worker.evaluate(
    (scans) => chrome.storage.local.set({ scans }),
    [
      {
        title: stored.seriesTitle,
        chapter: '1037',
        url: stored.finalUrl,
        whenWasItRead: 'Wed Oct 14 2026 20:15:00 GMT+0200 (CEST)',
        isFavorite: false,
      },
    ],
  );

  await extension.openPopup();
  await expect
    .poll(() => extension.stored('telemetry'))
    .toMatchObject({ today: { covers: { missing: 1 } } });
  await extension.closeItsPages();
  await extension.read(read.finalUrl);
  await expect
    .poll(() => extension.stored('telemetry'))
    .toMatchObject({ today: { covers: { missing: 2 } } });

  const popup = await extension.openPopup();
  await expect(row(popup, `${stored.seriesTitle}`)).toBeVisible();
  await expect(row(popup, `${read.seriesTitle}`)).toBeVisible();
  await extension.prove('series-without-covers', popup);
  const digest = await extension.digestSentFor(PAST_DAY);

  expect(JSON.parse(digest)).toMatchObject({
    embeds: [
      {
        title: expect.stringContaining(PAST_DAY),
        fields: expect.arrayContaining([
          {
            name: 'Missing covers per site',
            value: 'asurascans.com: 1\nmanhuaplus.com: 1',
          },
        ]),
      },
    ],
  });
  expect(digest).not.toContain('://');
  for (const { finalUrl, seriesTitle } of [stored, read]) {
    expect(digest).not.toContain(new URL(finalUrl).pathname);
    expect(digest).not.toContain(seriesTitle);
  }
});
