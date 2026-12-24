import { ListAccounts } from '../../domain/list-account';
import { SeriesLink } from '../../domain/list-sync';

const CONNECTED_AT = new Date('2024-11-01T09:00:00Z');

const notFound: SeriesLink = { kind: 'not-found', triedAt: new Date() };

export const DEV_LIST_ACCOUNTS: ListAccounts = new Map([
  [
    'anilist',
    {
      kind: 'connected',
      session: {
        accessToken: 'dev-access',
        obtainedAt: CONNECTED_AT,
        expiresAt: new Date('2125-11-01T09:00:00Z'),
      },
      syncsSince: CONNECTED_AT,
    },
  ],
  [
    'myanimelist',
    {
      kind: 'interrupted',
      cause: 'session-expired',
      syncsSince: CONNECTED_AT,
    },
  ],
]);

export const DEV_ANILIST_LINKS: Readonly<Record<string, SeriesLink>> = {
  'The Executioner': { kind: 'linked', mediaId: 1, settledChapter: 46 },
  'Omniscient Reader’s Viewpoint': {
    kind: 'linked',
    mediaId: 2,
    settledChapter: 246,
  },
  'Absolute Sword Sense': notFound,
  Local: notFound,
};
