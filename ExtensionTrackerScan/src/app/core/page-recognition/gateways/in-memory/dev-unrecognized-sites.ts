import { UnrecognizedSitesSnapshot } from '../../domain/unrecognized-sites';

export const DEV_UNRECOGNIZED_SITES: UnrecognizedSitesSnapshot = {
  waiting: [
    {
      host: 'example-scans.com',
      chapterUrl: 'https://example-scans.com/series/solo/chapter-12',
    },
    {
      host: 'reader.unknown-scans.net',
      chapterUrl:
        'https://reader.unknown-scans.net/en/series/the-necromancer-familys-young-heir-returns-to-the-academy/volume-3/chapter-108.5?view=long-strip&quality=high&from=recently-updated',
    },
    {
      host: 'asurascans.com',
      chapterUrl: 'https://asurascans.com/series/solo/chapter-12',
    },
  ],
  answeredHosts: [],
};
