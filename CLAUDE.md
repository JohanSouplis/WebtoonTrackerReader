Shared skills, agents and working rules (poteto-mode, pstack, TDD, delegation to subagents, validating
against the real app) live in the Home Repo: [`../home`](../home/CLAUDE.md). If it is missing from the
session, tell Johan before any non-trivial task.

## Coding standards

[`ExtensionTrackerScan/docs/standards/README.md`](ExtensionTrackerScan/docs/standards/README.md) is the
authority for all code in this repository. Read it, and the topic docs it links, before you write or review
code. Where the existing code contradicts those docs, the docs win: follow them and report the divergence.
Change a rule in `docs/standards/` first. Do not restate rules in this file.

## Verification

Before you call a change to `ExtensionTrackerScan/src/` done, run the
[`verify-extension`](.claude/skills/verify-extension/SKILL.md) skill: it drives the built extension on captured
real pages. Report which journeys ran and what stayed unverified.
