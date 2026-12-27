import { journeySeeing, ThrowawayRepository } from './throwaway-repository';

describe('Verified extension', () => {
  let repository: ThrowawayRepository;

  beforeEach(() => {
    repository = new ThrowawayRepository();
  });

  afterEach(() => repository.remove());

  it('should ask for nothing when only a spec, a fixture or a page changed', () => {
    repository.write('src/scan.spec.ts', 'spec');
    repository.write('src/scan.fixture.ts', 'fixture');
    repository.write('README.md', 'page');

    expect(repository.stop()).toMatchObject({ status: 0, stdout: '' });
    repository.commit();
    expect(repository.push('change').status).toBe(0);
  });

  it('should hold back a change of the extension that no journey tried', () => {
    repository.write('src/background.js', 'Library, renamed');

    expect(reasonOf(repository)).toContain('verify:extension');
    repository.commit();
    expect(repository.push('change')).toMatchObject({
      status: 1,
      stderr: expect.stringContaining('verify:extension'),
    });
  });

  it('should let a change go once every journey passed, until it is edited again', () => {
    repository.write('src/background.js', 'Library, renamed');
    expect(repository.npm('verify:extension').status).toBe(0);

    expect(repository.stop()).toMatchObject({ status: 0, stdout: '' });
    repository.commit();
    expect(repository.push('change').status).toBe(0);

    repository.write('src/background.js', 'Library, renamed twice');
    expect(reasonOf(repository)).toContain('verify:extension');
    repository.commit();
    expect(repository.push('change').status).toBe(1);
  });

  it('should ask only for the journeys that have not passed yet', () => {
    repository.write('src/background.js', 'Library, renamed');
    repository.write(
      'verify/extension/reading.journey.ts',
      journeySeeing('Library', 'renamed'),
    );

    repository.npm('verify:extension', ['-g', 'sees Library']);
    expect(reasonOf(repository)).toContain('the reader sees renamed');
    expect(reasonOf(repository)).not.toContain('the reader sees Library');

    repository.npm('verify:extension', ['-g', 'sees renamed']);
    expect(repository.stop()).toMatchObject({ status: 0, stdout: '' });
  });

  it('should ask again for a journey that fails after it passed', () => {
    repository.write('src/background.js', 'Library, renamed');
    repository.npm('verify:extension');

    repository.npm('verify:extension', ['-g', 'sees Library'], {
      BROWSER: 'missing',
    });

    expect(reasonOf(repository)).toContain('the reader sees Library');
  });

  it('should not count the journeys played on another build', () => {
    repository.write('src/background.js', 'Library, renamed');

    const run = repository.npm('verify:extension', [], {
      EXTENSION_BUILD: `${repository.app}/dist/extension-tracker-scan/browser`,
    });

    expect(run.status).toBe(0);
    expect(reasonOf(repository)).toContain('the reader sees Library');
  });

  it('should not count the journeys played while the code was edited', () => {
    repository.write('src/background.js', 'Library, renamed');

    const run = repository.npm('verify:extension', [], {
      EDITED_MEANWHILE: 'Library, renamed twice',
    });
    repository.write('src/background.js', 'Library, renamed');

    expect(run.status).toBe(0);
    expect(reasonOf(repository)).toContain('the reader sees Library');
  });

  it('should hold an agent back once, then let it stop', () => {
    repository.write('src/background.js', 'Library, renamed');

    expect(repository.stop({ stop_hook_active: true })).toMatchObject({
      status: 0,
      stdout: '',
    });
  });

  it('should let a branch be deleted and a tag be pushed', () => {
    repository.git('push', '--quiet', 'origin', 'change:old');
    repository.write('src/background.js', 'Library, renamed');
    repository.commit();
    repository.git('tag', 'v1');

    expect(repository.push('--delete', 'old').status).toBe(0);
    expect(repository.push('v1').status).toBe(0);
  });

  it('should ask for the journeys when main is unknown', () => {
    repository.git('update-ref', '-d', 'refs/remotes/origin/main');

    expect(reasonOf(repository)).toContain('verify:extension');
  });

  it('should refuse a push but not trap an agent when the check itself breaks', () => {
    repository.write('src/background.js', 'Library, renamed');
    repository.write('verify/.verified.json', 'not json');
    repository.commit();

    expect(repository.push('change').status).toBe(1);
    expect(repository.stop()).toMatchObject({
      status: 1,
      stdout: '',
      stderr: expect.stringContaining('Impossible'),
    });
  });

  it('should leave what is staged as it was', () => {
    repository.write('src/background.js', 'Library, staged');
    repository.git('add', '--all');
    repository.write('src/background.js', 'Library, not staged');
    repository.write('src/new.js', 'untracked');
    const before = repository.git('status', '--porcelain');

    repository.stop();

    expect(repository.git('status', '--porcelain')).toBe(before);
    expect(repository.git('diff', '--cached')).toContain('Library, staged');
  });
});

const reasonOf = (repository: ThrowawayRepository): string => {
  const { decision, reason } = JSON.parse(repository.stop().stdout);
  expect(decision).toBe('block');
  return reason;
};
