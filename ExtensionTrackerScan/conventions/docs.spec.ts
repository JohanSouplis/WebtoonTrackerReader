import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const REPOSITORY = join(__dirname, '..', '..');

const JUDGEMENT_PAGE = 'ExtensionTrackerScan/ARCHITECTURE.md';

const JUDGEMENT_PAGE_MAX_WORDS = 800;

const DOCS = [
  '.claude/skills/verify-extension/SKILL.md',
  '.claude/skills/verify-extension/features/README.md',
  '.claude/skills/verify-extension/features/consent.md',
  '.claude/skills/verify-extension/features/new-chapters.md',
  '.claude/skills/verify-extension/features/reading-list.md',
  '.claude/skills/verify-extension/features/reading.md',
  'CLAUDE.md',
  JUDGEMENT_PAGE,
  'ExtensionTrackerScan/CONTEXT.md',
  'ExtensionTrackerScan/README.md',
  'ExtensionTrackerScan/eval/new-chapters/README.md',
  'ExtensionTrackerScan/relay/README.md',
  'HANDOFF.md',
  'PRIVACY.md',
  'README.md',
  'docs/chrome-web-store.md',
];

describe('Documentation', () => {
  it('should hold no new page: turn the rule into a check, or add the page to DOCS on purpose', () => {
    expect(
      committedOrNew('*.md').filter((path) => !DOCS.includes(path)),
    ).toEqual([]);
  });

  it(`should keep the judgement page under ${JUDGEMENT_PAGE_MAX_WORDS} words: turn a line into a check to make room`, () => {
    expect(
      textOf(JUDGEMENT_PAGE).split(/\s+/).filter(Boolean).length,
    ).toBeLessThanOrEqual(JUDGEMENT_PAGE_MAX_WORDS);
  });

  it('should link only to files that exist', () => {
    expect(
      DOCS.flatMap((path) =>
        [...textOf(path).matchAll(/\]\((?!https?:|mailto:|#)([^)#]+)/g)]
          .map(([, target = '']) => target)
          .filter((target) => !target.startsWith('../home/'))
          .filter(
            (target) => !existsSync(join(REPOSITORY, dirname(path), target)),
          )
          .map((target) => `${path} -> ${target}`),
      ),
    ).toEqual([]);
  });
});

const textOf = (path: string): string =>
  readFileSync(join(REPOSITORY, path), 'utf8');

const committedOrNew = (pattern: string): string[] =>
  execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '--', pattern],
    { cwd: REPOSITORY, encoding: 'utf8' },
  )
    .split('\n')
    .filter((path) => path && existsSync(join(REPOSITORY, path)));
