import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

const APP = join(__dirname, '..');

const COPIED = [
  '.gitignore',
  '.githooks/pre-push',
  'ExtensionTrackerScan/scripts/verification.mjs',
  'ExtensionTrackerScan/scripts/verified.mjs',
  'ExtensionTrackerScan/scripts/prove-journey.mjs',
  'ExtensionTrackerScan/verify/.gitignore',
  'ExtensionTrackerScan/verify/extension/playwright.config.ts',
  'ExtensionTrackerScan/verify/extension/verified.reporter.mjs',
];

const BUILD_SCRIPT = `
const {
  appendFileSync,
  cpSync,
  readFileSync,
  writeFileSync,
} = require('node:fs');
appendFileSync(process.env.BUILDS, 'one build');
if (readFileSync('src/background.js', 'utf8').includes('does not compile')) {
  process.exit(1);
}
cpSync('src', 'dist/extension-tracker-scan/browser', { recursive: true });
if (process.env.EDITED_MEANWHILE) {
  writeFileSync('src/background.js', process.env.EDITED_MEANWHILE);
}
`;

const EXTENSION = `
import { expect, test as base } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BUILD =
  process.env['EXTENSION_BUILD'] ??
  resolve(__dirname, '../../dist/extension-tracker-scan/browser');

export const test = base.extend<{ screen: string }>({
  screen: async ({}, use, testInfo) => {
    if (process.env['BROWSER'] === 'missing') {
      throw new Error('No browser');
    }
    testInfo.annotations.push({ type: 'extension started' });
    await use(readFileSync(join(BUILD, 'background.js'), 'utf8'));
  },
});

export { expect };
`;

export type Ran = {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
};

export const journeySeeing = (...texts: readonly string[]): string =>
  [
    `import { expect, test } from './extension';`,
    ...texts.map(
      (text) =>
        `test('the reader sees ${text}', ({ screen }) => expect(screen).toContain('${text}'));`,
    ),
  ].join('\n');

export class ThrowawayRepository {
  private readonly folder = mkdtempSync(join(tmpdir(), 'scan-tracker-spec-'));
  readonly root = join(this.folder, 'checkout');
  readonly app = join(this.root, 'ExtensionTrackerScan');
  private readonly builds = join(this.folder, 'builds');

  constructor() {
    for (const path of COPIED) {
      cpSync(join(APP, '..', path), join(this.root, path), { recursive: true });
    }
    const { scripts } = JSON.parse(
      readFileSync(join(APP, 'package.json'), 'utf8'),
    );
    this.write(
      'package.json',
      JSON.stringify({
        name: 'throwaway',
        scripts: { ...scripts, 'verify:build': 'node build.js' },
      }),
    );
    this.write(
      'package-lock.json',
      JSON.stringify({
        name: 'throwaway',
        lockfileVersion: 3,
        packages: { '': { name: 'throwaway' } },
      }),
    );
    this.write('build.js', BUILD_SCRIPT);
    this.write('src/background.js', 'Library');
    this.write('verify/extension/extension.ts', EXTENSION);
    this.write(
      'verify/extension/reading.journey.ts',
      journeySeeing('Library', 'Li'),
    );
    mkdirSync(join(this.app, 'node_modules/@playwright'), { recursive: true });
    symlinkSync(
      join(APP, 'node_modules/@playwright/test'),
      join(this.app, 'node_modules/@playwright/test'),
      'junction',
    );
    this.git('init', '--quiet', '--initial-branch=main');
    this.git('init', '--quiet', '--bare', join(this.folder, 'origin.git'));
    this.git('remote', 'add', 'origin', join(this.folder, 'origin.git'));
    this.commit();
    this.git('push', '--quiet', 'origin', 'main');
    this.git('checkout', '--quiet', '-b', 'change');
    this.npm('prepare');
  }

  write(path: string, text: string): void {
    mkdirSync(dirname(join(this.app, path)), { recursive: true });
    writeFileSync(join(this.app, path), text);
  }

  commit(): void {
    this.git('add', '--all');
    this.git('commit', '--quiet', '--message', 'change');
  }

  git(...args: readonly string[]): string {
    const { status, stdout, stderr } = this.run('git', args, this.root);
    if (status !== 0) {
      throw new Error(stderr);
    }
    return stdout;
  }

  push(...args: readonly string[]): Ran {
    return this.run('git', ['push', 'origin', ...args], this.root);
  }

  npm(script: string, args: readonly string[] = [], env = {}): Ran {
    return this.run('npm', ['run', script, '--', ...args], this.app, { env });
  }

  stop(input: object = {}): Ran {
    return this.run(
      process.execPath,
      [join(this.app, 'scripts/verified.mjs'), '--stop-hook'],
      this.folder,
      { input: JSON.stringify({ stop_hook_active: false, ...input }) },
    );
  }

  hasBuilt(): boolean {
    return existsSync(this.builds);
  }

  remove(): void {
    rmSync(this.folder, { recursive: true, force: true });
  }

  private run(
    command: string,
    args: readonly string[],
    cwd: string,
    { env = {}, input = '' }: { env?: object; input?: string } = {},
  ): Ran {
    return spawnSync(command, args, {
      cwd,
      input,
      encoding: 'utf8',
      shell: process.platform === 'win32' && command === 'npm',
      env: {
        PATH: [join(APP, 'node_modules/.bin'), process.env['PATH']].join(
          delimiter,
        ),
        HOME: this.folder,
        USERPROFILE: this.folder,
        BUILDS: this.builds,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
        ...env,
      },
    });
  }
}
