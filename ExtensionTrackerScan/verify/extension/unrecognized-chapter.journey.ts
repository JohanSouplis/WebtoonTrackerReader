import { expect, Extension, row, test } from './extension';
import { capturedPageOf } from './replayed-page';

const PAST_DAY = '2026-01-01';

const endTelemetryDay = (extension: Extension): Promise<void> =>
  extension.worker.evaluate(async (day) => {
    const { telemetry } = await chrome.storage.local.get<{
      telemetry: { today: object };
    }>('telemetry');
    await chrome.storage.local.set({
      telemetry: { ...telemetry, today: { ...telemetry.today, day } },
    });
  }, PAST_DAY);

test('a chapter its site no longer lets us recognize sends the name of the site only', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  const title = `${capture.seriesTitle}`;
  const redesignedUrl = capture.finalUrl.replace(/chapter-107/, 'chapter-108');
  await extension.context.route(redesignedUrl, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><title>${title}</title><canvas width="800" height="1200"></canvas>`,
    }),
  );
  const popup = await extension.agreeToTracking();
  await extension.read(capture.finalUrl);
  await expect.poll(async () => (await extension.library()).length).toBe(1);
  const library = await extension.library();

  await extension.read(redesignedUrl);

  await expect
    .poll(() => extension.stored('telemetry'))
    .toMatchObject({ today: { parseMisses: { 'akazascans.org': 1 } } });
  expect(await extension.library()).toEqual(library);
  expect(extension.relayed).toEqual([]);
  await popup.reload();
  await expect(row(popup, title).getByText('Ch. 107')).toBeVisible();
  await extension.prove('library-unchanged', popup);

  await endTelemetryDay(extension);
  await extension.ringAlarm('send-daily-digest');

  await expect.poll(() => extension.relayed.length).toBe(1);
  const [digest] = extension.relayed;
  expect(JSON.parse(digest)).toMatchObject({
    embeds: [
      {
        title: expect.stringContaining(PAST_DAY),
        fields: expect.arrayContaining([
          { name: 'Unreadable pages per site', value: 'akazascans.org: 1' },
        ]),
      },
    ],
  });
  expect(digest).not.toContain(new URL(redesignedUrl).pathname);
  expect(digest).not.toContain(title);
});
