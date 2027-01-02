type WebsiteFormat =
  | { readonly pageTitle: string; readonly url?: string }
  | { readonly chapterThenTitle: RegExp };

export type WebsitePattern = {
  readonly host: string;
  readonly chapterPath?: string;
  readonly formats: readonly WebsiteFormat[];
  readonly excludedUrlPart?: string;
  readonly excludedTitlePart?: string | RegExp;
  readonly temporaryPageTitles?: readonly string[];
};

export const WEBSITE_PATTERNS: readonly WebsitePattern[] = [
  {
    host: 'manhuatop.org',
    formats: [
      {
        pageTitle: 't§ Manhwa  -  Chapter §c§ - Top Manhua',
      },
      {
        pageTitle: 't§ Manhwa - Chapter §c§ - Top Manhua',
      },
    ],
  },
  {
    host: 'arvencomics.com',
    formats: [
      {
        pageTitle: 't§ Chapter §c§',
      },
    ],
  },
  {
    host: 'comick',
    formats: [
      {
        pageTitle: 'Ch. §c§ (en) - §t§ - ',
      },
      {
        pageTitle: 'Chapter §c§ (English) - §t§ | ComicK',
      },
    ],
  },
  {
    host: 'reaper-scan.net',
    formats: [
      {
        pageTitle: 'Read §t§ Chapter §c§ ⚡ Reaper-scan | Read Manga Everyday',
      },
    ],
  },
  {
    host: 'mangadex.org',
    formats: [
      {
        pageTitle: 'Chapter §c§ - §t§ - MangaDex',
      },
      {
        pageTitle: 'Capítulo §c§ - §t§ - MangaDex',
      },
    ],
    excludedUrlPart: 'title',
    excludedTitlePart: 'Oneshot',
    temporaryPageTitles: [
      'Loading... - MangaDex',
      'MangaDex - Browser verification...',
    ],
  },
  {
    host: 'scantrad-union.com',
    formats: [
      {
        pageTitle: 't§ - §c§ | Scantrad Union',
      },
    ],
  },
  {
    host: 'manta.net',
    formats: [
      {
        pageTitle: 'Episode §c§ - §t§ | Manta',
      },
    ],
  },
  {
    host: 'webtoons.com',
    excludedUrlPart: '/list?title_no=',
    formats: [
      {
        pageTitle: 'Episode §c§ | §t',
      },
      {
        pageTitle: 'Chapter §c§ | §t',
      },
      {
        pageTitle: 'Ep. §c§ | §t',
      },
      {
        pageTitle: 'Chapter §c§ | §t',
      },
      {
        pageTitle: 'Ep.§c§ | §t',
      },
      {
        pageTitle: 'EP §c§ | §t',
      },
      {
        pageTitle: '第§c§話§ | §t',
      },
    ],
  },
  {
    host: 'tappytoon.com',
    formats: [
      {
        pageTitle: 'Read Episode §c§ - §t§ | Tappytoon',
      },
    ],
  },
  {
    host: 'bato.to',
    formats: [
      {
        pageTitle: 't§ - Chapter §c',
      },
      {
        pageTitle: 't§ - Episode §c',
      },
      {
        pageTitle: 't§ - Volume§ Y §Chapter §c',
      },
      {
        pageTitle: 't§ (Ch §c§',
      },
      {
        pageTitle: 't§ - episode §c§ - Read Free Manga Online at Bato.To',
      },
    ],
  },
  {
    host: 'mangaplus.shueisha.co.jp',
    formats: [
      {
        pageTitle: '[#§c§] §t§ | MANGA Plus',
      },
    ],
  },
  {
    host: 'mangadistrict',
    formats: [
      {
        pageTitle: 't§ - Chapter §c§ - MANGA DISTRICT',
      },
      {
        pageTitle: 't§ | MANGA DISTRICT',
        url: 'chapter-§c§/',
      },
    ],
  },
  {
    host: 'leercapitulo.co',
    formats: [
      {
        pageTitle: 't§ Capitulo §c§ | LeerCapitulo',
      },
    ],
  },
  {
    host: 'battwo.com',
    formats: [
      {
        pageTitle: 't§ - Volume§ §Chapter §c',
      },
    ],
  },
  {
    host: 'weebcentral.com',
    chapterPath: '/chapters/',
    formats: [
      {
        chapterThenTitle: /^[^|]*?(\d+(?:\.\d+)?) \| (.+) \| Weeb Central$/,
      },
    ],
    excludedTitlePart:
      /^(?:[^|\d]+|[^|]*\bPrologue [\d.]+) \| .+ \| Weeb Central$/,
  },
];
