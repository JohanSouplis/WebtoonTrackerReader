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

const replayUnreadablePage = (
  extension: Extension,
  url: string,
  title: string,
  embedded = '',
): Promise<void> =>
  extension.context.route(url, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><title>${title}</title><canvas width="800" height="1200"></canvas>${embedded}`,
    }),
  );

test('a chapter its site no longer lets us recognize sends the name of the site only', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  const title = `${capture.seriesTitle}`;
  const redesignedUrl = capture.finalUrl.replace(/chapter-107/, 'chapter-108');
  await replayUnreadablePage(extension, redesignedUrl, title);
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

test('the reader sends in one click a site the extension could not read, and nothing about it leaves before', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  const redesignedUrl = capture.finalUrl.replace(/chapter-107/, 'chapter-108');
  const sent = 'https://unknown-scans.net/read/solo/chapter-12?view=strip';
  const dismissed = 'https://garden-shop.com/handbook/chapter-3';
  const later = 'https://later-scans.net/read/solo/chapter-1';
  const embedded = 'https://embedded-player.net/watch/chapter-7';
  await replayUnreadablePage(
    extension,
    redesignedUrl,
    `${capture.seriesTitle}`,
  );
  await replayUnreadablePage(
    extension,
    sent,
    'Unknown Scans',
    `<iframe src="${embedded}"></iframe>`,
  );
  await replayUnreadablePage(extension, embedded, 'Embedded Player');
  await replayUnreadablePage(extension, dismissed, 'Garden Shop');
  await replayUnreadablePage(extension, later, 'Later Scans');
  const waitingAddresses = async (): Promise<string[]> => {
    const sites = (await extension.stored('unrecognized-sites')) as
      { readonly waiting: readonly { chapterUrl: string }[] } | undefined;
    return (sites?.waiting ?? []).map(({ chapterUrl }) => chapterUrl);
  };
  const popup = await extension.agreeToTracking();
  await extension.read(capture.finalUrl);
  await expect.poll(async () => (await extension.library()).length).toBe(1);
  await extension.read(redesignedUrl);
  await expect
    .poll(() => extension.stored('telemetry'))
    .toMatchObject({ today: { parseMisses: { 'akazascans.org': 1 } } });

  await extension.read(`${sent}#page-4`);
  await expect.poll(waitingAddresses).toEqual([sent]);
  await extension.read(dismissed);
  await expect.poll(waitingAddresses).toEqual([dismissed, sent]);
  await endTelemetryDay(extension);
  await extension.ringAlarm('send-daily-digest');

  await expect.poll(() => extension.relayed.length).toBe(1);
  expect(extension.relayed[0]).toContain('akazascans.org: 1');
  expect(extension.relayed[0]).not.toMatch(
    /unknown-scans|garden-shop|embedded-player/,
  );
  await popup.reload();
  await popup
    .getByRole('button', { name: 'Request a site (2 sites to send)' })
    .click();
  const sites = popup.getByRole('region', {
    name: "Sites Scan Tracker couldn't read",
  });
  await expect(sites.getByRole('listitem')).toHaveCount(2);
  await expect(sites.getByText(sent, { exact: true })).toBeVisible();
  await expect(sites.getByText(dismissed, { exact: true })).toBeVisible();
  await extension.prove('sites-waiting', popup);
  expect(extension.relayed).toHaveLength(1);

  await sites
    .getByRole('button', { name: 'Send unknown-scans.net' })
    .dblclick();

  await expect(sites.getByRole('status')).toHaveText(
    "Sent unknown-scans.net. Thanks, we'll review it.",
  );
  await expect(sites.getByRole('listitem')).toHaveCount(1);
  await extension.prove('site-sent', popup);
  await sites.getByRole('button', { name: 'Dismiss garden-shop.com' }).click();
  await expect(sites.getByRole('listitem')).toHaveCount(0);

  await extension.read(sent);
  await extension.read(dismissed);
  await extension.read(later);
  await expect.poll(waitingAddresses).toContain(later);
  expect(await waitingAddresses()).toEqual([later]);
  await popup.reload();
  await expect(
    popup.getByRole('button', { name: 'Request a site (1 site to send)' }),
  ).toBeVisible();
  await extension.prove('answered-sites-stay-away', popup);
  expect(extension.relayed).toHaveLength(2);
  expect(JSON.parse(extension.relayed[1])).toEqual({
    content: `📢 **New website proposed :**\n\`\`\`${sent}\`\`\``,
  });
});
