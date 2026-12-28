import {
  BrowserContext,
  chromium,
  expect,
  Locator,
  Page,
  test as base,
  Worker,
} from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { replayedPage } from './replayed-page';

const BUILD =
  process.env['EXTENSION_BUILD'] ??
  resolve(__dirname, '../../dist/extension-tracker-scan/browser');
const EVIDENCE =
  process.env['EXTENSION_EVIDENCE'] ?? resolve(__dirname, '../.evidence');
const RELAY_HOST = 'scan-tracker-relay.vercel.app';

export type StoredScan = {
  readonly title: string;
  readonly chapter: string;
  readonly url: string;
  readonly isFavorite: boolean;
  readonly rating?: number;
};

export class Extension {
  readonly requests: string[] = [];
  readonly relayed: string[] = [];
  readonly unreplayed: string[] = [];
  readonly errors: string[] = [];
  private readonly heldAnswers = new Map<string, Promise<void>>();
  private shots = 0;

  constructor(
    readonly context: BrowserContext,
    readonly worker: Worker,
    private readonly evidence: string,
  ) {}

  async replayTheWeb(): Promise<void> {
    await this.context.route(/^https?:/, async (route) => {
      const request = route.request();
      const url = request.url();
      const isFromExtension = request.serviceWorker() !== null;
      if (isFromExtension) {
        this.requests.push(`${request.method()} ${url}`);
        await this.heldAnswers.get(url);
      }
      if (new URL(url).hostname === RELAY_HOST) {
        this.relayed.push(`${request.postData()}`);
        return route.fulfill({ status: 200, json: {} });
      }
      const page = replayedPage(url);
      if (page) {
        return route.fulfill({
          status: page.status,
          contentType: 'text/html; charset=utf-8',
          body: page.body,
        });
      }
      this.unreplayed.push(url);
      return route.abort();
    });
    this.context.on('weberror', (error) =>
      this.errors.push(error.error().message),
    );
  }

  holdAnswer(url: string): () => void {
    let release = (): void => undefined;
    this.heldAnswers.set(
      url,
      new Promise((answer) => {
        release = answer;
      }),
    );
    return release;
  }

  async openPopup(): Promise<Page> {
    const popup = await this.context.newPage();
    await popup.setViewportSize({ width: 750, height: 600 });
    await popup.goto(new URL('index.html?popup', this.worker.url()).href);
    return popup;
  }

  async agreeToTracking(): Promise<Page> {
    const popup = await this.openPopup();
    await popup
      .getByRole('button', { name: 'Agree and start tracking' })
      .click();
    await expect(popup.getByRole('button', { name: 'About' })).toBeVisible();
    return popup;
  }

  async closeItsPages(): Promise<void> {
    const itsAddress = new URL('/', this.worker.url()).href;
    await Promise.all(
      this.context
        .pages()
        .filter((page) => page.url().startsWith(itsAddress))
        .map((page) => page.close()),
    );
  }

  async read(url: string): Promise<Page> {
    const page = await this.context.newPage();
    await page.goto(url);
    return page;
  }

  async stored(key: string): Promise<unknown> {
    return this.worker.evaluate(
      async (name) => (await chrome.storage.local.get(name))[name],
      key,
    );
  }

  async library(): Promise<StoredScan[]> {
    return ((await this.stored('scans')) ?? []) as StoredScan[];
  }

  async watchedTitles(): Promise<string[]> {
    const stored = await this.worker.evaluate(() =>
      chrome.storage.local.get(null),
    );
    return Object.keys(stored).filter((key) => key.startsWith('watch:'));
  }

  async holdNextLibrarySave(heldMs: number): Promise<void> {
    await this.worker.evaluate((ms) => {
      const storage = chrome.storage.local;
      const save = storage.set.bind(storage);
      const holding = 'holdingLibrarySave';
      const hold = async (items: Record<string, unknown>): Promise<void> => {
        if ('scans' in items) {
          Object.assign(storage, { set: save });
          Object.assign(self, { [holding]: true });
          await new Promise((resume) => setTimeout(resume, ms));
          Object.assign(self, { [holding]: false });
        }
        return save(items);
      };
      Object.assign(storage, { set: hold });
    }, heldMs);
  }

  async isHoldingLibrarySave(): Promise<boolean> {
    return this.worker.evaluate(
      () => Reflect.get(self, 'holdingLibrarySave') === true,
    );
  }

  async recordedErrors(): Promise<unknown> {
    const telemetry = (await this.stored('telemetry')) as
      { readonly today?: { readonly errors?: unknown } } | undefined;
    return telemetry?.today?.errors ?? {};
  }

  async badge(): Promise<string> {
    return this.worker.evaluate(() => chrome.action.getBadgeText({}));
  }

  async ringAlarm(name: string): Promise<void> {
    await this.worker.evaluate(
      (alarm) => chrome.alarms.create(alarm, { when: Date.now() }),
      name,
    );
  }

  async digestSentFor(day: string): Promise<string> {
    await this.worker.evaluate(async (countedDay) => {
      const { telemetry } = await chrome.storage.local.get<{
        telemetry: { today: object };
      }>('telemetry');
      await chrome.storage.local.set({
        telemetry: {
          ...telemetry,
          today: { ...telemetry.today, day: countedDay },
        },
      });
    }, day);
    await this.ringAlarm('send-daily-digest');
    await expect.poll(() => this.relayed.length).toBe(1);
    return this.relayed[0];
  }

  async prove(step: string, page: Page): Promise<void> {
    this.shots += 1;
    const name = `${String(this.shots).padStart(2, '0')}-${step}`;
    await page.screenshot({
      path: join(this.evidence, `${name}.png`),
      animations: 'disabled',
    });
    await this.writeStorage(name);
  }

  async writeReport(): Promise<void> {
    await this.writeStorage('end');
    await this.write(
      'network.txt',
      [
        '# sent by the extension',
        ...this.requests,
        '',
        '# received by the relay',
        ...this.relayed,
        '',
        '# asked but never captured, so aborted',
        ...this.unreplayed,
        '',
        '# errors',
        ...this.errors,
        '',
      ].join('\n'),
    );
  }

  private async writeStorage(name: string): Promise<void> {
    const storage = await this.worker.evaluate(() =>
      chrome.storage.local.get(null),
    );
    await this.write(`${name}.storage.json`, JSON.stringify(storage, null, 2));
  }

  private async write(name: string, text: string): Promise<void> {
    await mkdir(this.evidence, { recursive: true });
    await writeFile(join(this.evidence, name), text);
  }
}

export const row = (popup: Page, title: string): Locator =>
  popup
    .getByRole('list', { name: 'Library' })
    .getByRole('listitem')
    .filter({ has: popup.getByRole('link', { name: title, exact: true }) });

export const test = base.extend<{ extension: Extension }>({
  extension: async ({}, use, testInfo) => {
    if (!existsSync(join(BUILD, 'background.js'))) {
      throw new Error('The extension is not built: run npm run verify:build');
    }
    const executablePath = process.env['PW_CHROMIUM_PATH'];
    const context = await chromium.launchPersistentContext('', {
      ...(executablePath ? { executablePath } : { channel: 'chromium' }),
      headless: true,
      locale: 'en-US',
      timezoneId: 'Europe/Paris',
      reducedMotion: 'reduce',
      args: [
        `--disable-extensions-except=${BUILD}`,
        `--load-extension=${BUILD}`,
        '--host-resolver-rules=MAP * ~NOTFOUND',
      ],
    });
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent('serviceworker'));
    await expect
      .poll(() => worker.evaluate(() => 'chrome' in self && !!chrome.storage))
      .toBe(true);
    const extension = new Extension(
      context,
      worker,
      join(EVIDENCE, testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()),
    );
    await extension.replayTheWeb();
    testInfo.annotations.push({ type: 'extension started' });
    await use(extension);
    await extension.writeReport();
    const recordedErrors = await extension.recordedErrors();
    await context.close();
    expect(extension.errors).toEqual([]);
    expect(recordedErrors).toEqual({});
  },
});

export { expect };
