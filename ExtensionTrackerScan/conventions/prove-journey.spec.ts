import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  journeySeeing,
  Ran,
  ThrowawayRepository,
} from './throwaway-repository';

const JOURNEY = 'verify/extension/reading.journey.ts';

describe('Journey that proves a change', () => {
  let repository: ThrowawayRepository;

  beforeEach(() => {
    repository = new ThrowawayRepository();
  });

  afterEach(() => {
    const checkouts = repository.git('worktree', 'list').trim().split('\n');
    repository.remove();
    expect(checkouts).toHaveLength(1);
  });

  it('should ask for no proof when the code of the extension is the same', () => {
    repository.write('src/scan.spec.ts', 'spec');
    repository.write('scripts/icons.js', 'script');
    repository.commit();

    expect(prove(repository)).toMatchObject({ status: 0, hasBuilt: false });
  });

  it('should refuse a change without a journey before it builds anything', () => {
    change(repository, 'Library, renamed');

    expect(prove(repository)).toMatchObject({
      status: 1,
      stdout: expect.stringContaining('sans effet visible'),
      hasBuilt: false,
    });
  });

  it('should accept a change without a journey when it bears the label', () => {
    change(repository, 'Library, renamed');

    expect(prove(repository, { NO_VISIBLE_EFFECT: 'true' })).toMatchObject({
      status: 0,
      hasBuilt: false,
    });
  });

  it('should accept a journey that fails on the old code and passes on the new one', () => {
    repository.write(JOURNEY, journeySeeing('Library', 'renamed'));
    change(repository, 'Library, renamed');

    const summary = join(repository.app, 'node_modules', 'summary');
    const proof = prove(repository, { GITHUB_STEP_SUMMARY: summary });

    expect(proof.status).toBe(0);
    expect(resultsOf(proof)).toEqual([
      '| the reader sees Library | réussit | réussit |',
      '| the reader sees renamed | échoue | réussit |',
    ]);
    expect(readFileSync(summary, 'utf8')).toContain(
      '| the reader sees renamed | échoue | réussit |',
    );
  });

  it('should refuse a journey that already passes on the old code', () => {
    repository.write(JOURNEY, journeySeeing('Library', 'Lib'));
    change(repository, 'Library, renamed');

    const proof = prove(repository);

    expect(proof.status).toBe(1);
    expect(resultsOf(proof)).toEqual([
      '| the reader sees Library | réussit | pas lancé |',
      '| the reader sees Lib | réussit | pas lancé |',
    ]);
  });

  it('should refuse a journey that fails on the new code too', () => {
    repository.write(JOURNEY, journeySeeing('missing'));
    change(repository, 'Library, renamed');

    const proof = prove(repository);

    expect(proof.status).toBe(1);
    expect(resultsOf(proof)).toEqual([
      '| the reader sees missing | échoue | échoue |',
    ]);
  });

  it('should not take a journey that fails only once on the old code for a proof', () => {
    repository.write(
      JOURNEY,
      `import { expect, test } from './extension';
test('the reader is lucky', ({ screen }, { retry }) => expect(screen && retry).toBe(1));`,
    );
    change(repository, 'Library, renamed');

    const proof = prove(repository);

    expect(proof.status).toBe(1);
    expect(resultsOf(proof)).toEqual([
      '| the reader is lucky | réussit | pas lancé |',
    ]);
  });

  it('should not take an extension that does not start for a proof', () => {
    repository.write(
      JOURNEY,
      `${journeySeeing('Library', 'renamed')}
test.describe.configure({ mode: 'serial' });`,
    );
    change(repository, 'Library, renamed');

    const proof = prove(repository, { BROWSER: 'missing' });

    expect(proof).toMatchObject({
      status: 1,
      stdout: expect.stringContaining("ce n'est pas une preuve"),
    });
    expect(resultsOf(proof)).toEqual([
      "| the reader sees Library | n'a pas démarré | pas lancé |",
      "| the reader sees renamed | n'a pas démarré | pas lancé |",
    ]);
  });

  it('should not take a file without any journey for a proof', () => {
    repository.write(JOURNEY, '');
    change(repository, 'Library, renamed');

    expect(prove(repository)).toMatchObject({
      status: 1,
      stdout: expect.stringContaining("ce n'est pas une preuve"),
    });
  });

  it('should not take an old code that does not build for a proof', () => {
    change(repository, 'does not compile');
    repository.git('push', '--quiet', '--no-verify', 'origin', 'change:main');
    repository.write(JOURNEY, journeySeeing('renamed'));
    change(repository, 'Library, renamed');

    expect(prove(repository)).toMatchObject({
      status: 1,
      stdout: expect.stringContaining("L'ancien code ne se construit pas"),
    });
  });

  it('should tell GitHub whether a proof is needed, without building', () => {
    const output = join(repository.app, 'node_modules', 'output');
    repository.write(JOURNEY, journeySeeing('renamed'));
    change(repository, 'Library, renamed');

    const plan = repository.npm('verify:journey', ['--plan', 'origin/main'], {
      GITHUB_OUTPUT: output,
    });

    expect(plan.status).toBe(0);
    expect(readFileSync(output, 'utf8')).toBe('proof=needed\n');
    expect(repository.hasBuilt()).toBe(false);
  });
});

const change = (repository: ThrowawayRepository, screen: string): void => {
  repository.write('src/background.js', screen);
  repository.commit();
};

const prove = (
  repository: ThrowawayRepository,
  env = {},
): Ran & { readonly hasBuilt: boolean } => ({
  ...repository.npm('verify:journey', [], env),
  hasBuilt: repository.hasBuilt(),
});

const resultsOf = ({ stdout }: Ran): string[] =>
  stdout.split('\n').filter((line) => /^\| the reader/.test(line));
