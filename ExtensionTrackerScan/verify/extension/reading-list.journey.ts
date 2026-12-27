import { BrowserContext, Page } from '@playwright/test';
import { expect, Extension, test } from './extension';
import { capturedPageOf } from './replayed-page';

const SETTLING_MS = 8000;

type Entry = { readonly status: string; readonly num_chapters_read: number };

type SimulatedMyAnimeList = {
  readonly searches: string[];
  readonly saved: Entry[];
};

const simulateMyAnimeList = async (
  context: BrowserContext,
  title: string,
): Promise<SimulatedMyAnimeList> => {
  const list: SimulatedMyAnimeList = { searches: [], saved: [] };
  const manga = () => ({
    id: 1,
    title,
    media_type: 'manhwa',
    num_chapters: 0,
    my_list_status: list.saved.at(-1),
  });
  await context.route('https://myanimelist.net/v1/oauth2/token', (route) =>
    route.fulfill({
      json: {
        access_token: 'simulated',
        refresh_token: 'simulated',
        expires_in: 2678400,
      },
    }),
  );
  await context.route('https://api.myanimelist.net/v2/**', (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (request.method() === 'PATCH') {
      const update = new URLSearchParams(request.postData() ?? '');
      list.saved.push({
        status: `${update.get('status')}`,
        num_chapters_read: Number(update.get('num_chapters_read')),
      });
      return route.fulfill({ json: list.saved.at(-1) });
    }
    if (pathname === '/v2/manga') {
      list.searches.push(`${searchParams.get('q')}`);
      return route.fulfill({ json: { data: [{ node: manga() }] } });
    }
    return route.fulfill({ json: manga() });
  });
  return list;
};

const approveSignIn = (extension: Extension): Promise<void> =>
  extension.worker.evaluate(() => {
    chrome.identity.launchWebAuthFlow = async ({ url }) => {
      const { searchParams } = new URL(url);
      const answer = new URLSearchParams({
        code: 'simulated',
        state: `${searchParams.get('state')}`,
      });
      return `${searchParams.get('redirect_uri')}?${answer}`;
    };
  });

const openAbout = async (extension: Extension): Promise<Page> => {
  const popup = await extension.agreeToTracking();
  await popup.getByRole('button', { name: 'About' }).click();
  return popup;
};

test('a connected MyAnimeList list follows the chapters read and never goes back', async ({
  extension,
}) => {
  const { capture } = capturedPageOf('akazascans.org');
  const nextUrl = capture.finalUrl.replace(/chapter-107/, 'chapter-108');
  const myAnimeList = await simulateMyAnimeList(
    extension.context,
    `${capture.seriesTitle}`,
  );
  const about = await openAbout(extension);
  const section = about.getByRole('group', { name: 'MyAnimeList' });
  await expect(about.getByText('AniList', { exact: true })).toHaveCount(0);

  await approveSignIn(extension);
  await section.getByRole('button', { name: 'Connect MyAnimeList' }).click();
  await expect(section.getByRole('status')).toHaveText('Connected.');

  await extension.read(capture.finalUrl);
  await expect
    .poll(() => myAnimeList.saved)
    .toEqual([{ status: 'reading', num_chapters_read: 107 }]);
  await extension.read(nextUrl);
  await expect
    .poll(() => myAnimeList.saved.at(-1)?.num_chapters_read)
    .toBe(108);
  await expect(section).toContainText('1 series synced.');
  await section.scrollIntoViewIfNeeded();
  await extension.prove('list-synced', about);

  await extension.read(capture.finalUrl);
  await expect
    .poll(async () => (await extension.library())[0].chapter)
    .toBe('107');
  await about.waitForTimeout(SETTLING_MS);
  expect(myAnimeList.saved).toHaveLength(2);
  expect(myAnimeList.searches).toEqual([capture.seriesTitle]);

  await section.getByRole('button', { name: 'Disconnect MyAnimeList' }).click();
  await expect(section.getByRole('status')).toHaveText('Not connected.');
  expect(await extension.stored('list-account:myanimelist')).toBeUndefined();
  await extension.prove('list-disconnected', about);
});
