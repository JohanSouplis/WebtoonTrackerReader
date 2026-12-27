# Scan Tracker

A Chrome extension that remembers where you stopped in every manga, manhwa and webtoon you read.
[Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/tracker-reader-manga-webt/phpcbnalhbfngbciblccmpmmjlgdehjk).

- Records the chapter you are reading, on the sites it knows and on many it has never seen.
- Imports what you already read from your Chrome history.
- Tells you when a series you follow has a new chapter.
- Keeps your MyAnimeList list up to date, if you connect it.

It reads nothing before you agree. There is no account to create: your library stays in your browser, and goes to
MyAnimeList only if you connect it.
What it sends and when: [`PRIVACY.md`](PRIVACY.md).

## How it is built

Angular and TypeScript, with a business core that knows neither Angular nor Chrome.

```
popup (Angular) ─┐                                    ┌─ Chrome storage, history, alarms
service worker ──┼─▶ use cases ─▶ domain ─▶ ports ◀───┼─ reading sites, MyAnimeList
content script ──┘                                    └─ in-memory doubles for the tests
```

The core is split into bounded contexts: the library, page recognition, new chapters, covers, reading lists, consent,
diagnostics. [The context map](ExtensionTrackerScan/context-map.cjs) says what each one lets the others see.

These rules are not only written down. Every pull request checks the layers, the contexts and the coding rules, runs the
tests, then loads the built extension in a real Chromium and replays pages captured on real sites.

## Going further

| | |
|---|---|
| Run it and test it | [`ExtensionTrackerScan/README.md`](ExtensionTrackerScan/README.md) |
| What the code cannot say (French) | [`ARCHITECTURE.md`](ExtensionTrackerScan/ARCHITECTURE.md) |
| Its vocabulary (French) | [`CONTEXT.md`](ExtensionTrackerScan/CONTEXT.md) |
