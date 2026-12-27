Shared skills, agents and working rules (poteto-mode, pstack, TDD, delegation to subagents, validating
against the real app) live in the Home Repo: [`../home`](../home/CLAUDE.md). If it is missing from the
session, tell Johan before any non-trivial task.

## Coding standards

The code and its checks are the authority: follow the code around you, and let the checks refuse the rest. From
`ExtensionTrackerScan/`: `npm run verify:architecture`, `npm run verify:code`, `npx jest`.

- [`ARCHITECTURE.md`](ExtensionTrackerScan/ARCHITECTURE.md): the judgement and the choices no check can hold. Read it
  before you design or undo something.
- [`CONTEXT.md`](ExtensionTrackerScan/CONTEXT.md): the vocabulary.

When you correct the same thing twice, write a check that fails on it, not a sentence.

## Verification

Before you call a change to `ExtensionTrackerScan/src/` done, run the
[`verify-extension`](.claude/skills/verify-extension/SKILL.md) skill: it drives the built extension on captured
real pages. Report which journeys ran and what stayed unverified.

`git push` refuses a commit until every journey has passed on that exact code. The CI refuses a change to `src/` unless
a journey of the same pull request fails before it and passes after it (`npm run verify:journey`). Only Johan puts the
`sans effet visible` label that waives this: ask him for it, never put it.
