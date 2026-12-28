const PLATFORM = ["ports/clock", "ports/timer", "ports/transaction-performer"];
const CONSENT_ANSWER = ["ports/tracking-consent-repository"];
const REPORT_CHOICE = ["domain/report-settings", "ports/report-settings-repository"];
const EVENTS = ["domain/telemetry", "ports/telemetry-recorder"];
const TRACKED_SCANS = ["domain/scan-snapshot", "ports/tracked-scans"];

module.exports = {
  consent: {},
  diagnostics: { consent: [...CONSENT_ANSWER, ...REPORT_CHOICE] },
  "page-recognition": { diagnostics: EVENTS },
  library: {
    consent: [...CONSENT_ANSWER, ...REPORT_CHOICE],
    diagnostics: EVENTS,
    "page-recognition": [
      "domain/reading",
      "domain/parsed-page",
      "domain/parse-miss-event",
      "domain/page-title-parser",
      "domain/series-page",
      "domain/verified-websites",
      "ports/crash-reporter",
      "ports/unrecognized-sites-repository",
    ],
  },
  covers: {
    consent: CONSENT_ANSWER,
    diagnostics: EVENTS,
    "page-recognition": [
      "domain/parsed-page",
      "domain/page-title-parser",
      "domain/series-page",
      "ports/page-reader",
    ],
    library: TRACKED_SCANS,
  },
  "new-chapters": {
    consent: CONSENT_ANSWER,
    diagnostics: EVENTS,
    "page-recognition": ["domain/page-lexicon"],
    library: TRACKED_SCANS,
  },
  "reading-lists": { consent: CONSENT_ANSWER, library: TRACKED_SCANS },
  "store-rating": { library: TRACKED_SCANS },
  "library-upkeep": {
    library: ["domain/scan-snapshot", "ports/scan-repository"],
    covers: ["domain/cover", "ports/cover-repository"],
    "new-chapters": ["domain/chapter-watch", "ports/chapter-watch-repository"],
  },
  "*": { platform: PLATFORM },
};
