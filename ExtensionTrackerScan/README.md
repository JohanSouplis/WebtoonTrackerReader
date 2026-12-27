# Scan Tracker, the extension

Setup and everyday commands. What the extension does and how it is designed: [`../README.md`](../README.md).
The rules for the code: [`docs/standards/`](docs/standards/README.md). Why it is built this way:
[`docs/decisions/`](docs/decisions/README.md) (both in French).

```bash
npm ci
npm start          # the popup on http://localhost:4200, with in-memory data
npm run build      # the extension, in dist/extension-tracker-scan/browser
```

To try the build, open `chrome://extensions`, turn on developer mode and load that folder unpacked.

| Command | What it checks |
|---|---|
| `npm test` | The rules of the domain, the use cases, the gateways and the components |
| `npm run verify:architecture` | Who may import whom: layers and bounded contexts |
| `npm run verify:code` | The coding rules and the formatting |
| `npm run verify:ui` | Every screen, compared with its reference picture |
| `npm run verify:extension` | The built extension in Chromium, on captured real pages |
| `npm run eval:parser` | How many real chapter pages are read correctly |

All but the last run on every pull request.
