import { AniListReadingList } from './anilist-reading-list.gateway';
import {
  json,
  useFetchAnswering,
} from '../../platform/gateways/recorded-fetch.fixture';

describe('AniListReadingList', () => {
  it('should search the manga with the title and the session of the reader', async () => {
    const requests = useFetchAnswering(json({ data: { Page: { media: [] } } }));

    await new AniListReadingList().search('Solo Leveling', 'access');

    expect(requests).toEqual([
      {
        method: 'POST',
        url: 'https://graphql.anilist.co/',
        headers: {
          accept: 'application/json',
          authorization: 'Bearer access',
          'content-type': 'application/json',
        },
        body: expect.any(String),
      },
    ]);
    const { query, variables } = JSON.parse(requests[0].body);
    expect(query).toContain('media(search: $title, type: MANGA)');
    expect(variables).toEqual({ title: 'Solo Leveling' });
  });

  it('should give every title, the format, the chapters and the entry of the series found', async () => {
    useFetchAnswering(
      json({
        data: {
          Page: {
            media: [
              {
                id: 105398,
                chapters: 201,
                format: 'MANGA',
                title: {
                  romaji: 'Na Honjaman Level Up',
                  english: 'Solo Leveling',
                  native: '나 혼자만 레벨업',
                },
                synonyms: ['I Level Up Alone', ''],
                mediaListEntry: { progress: 12, status: 'CURRENT' },
              },
              {
                id: 102286,
                chapters: null,
                format: 'NOVEL',
                title: {
                  romaji: 'Na Honjaman Level Up',
                  english: null,
                  native: null,
                },
                synonyms: [],
                mediaListEntry: null,
              },
            ],
          },
        },
      }),
    );

    expect(await new AniListReadingList().search('Solo', 'access')).toEqual({
      kind: 'answered',
      value: [
        {
          mediaId: 105398,
          titles: [
            'Na Honjaman Level Up',
            'Solo Leveling',
            '나 혼자만 레벨업',
            'I Level Up Alone',
          ],
          isNovel: false,
          totalChapters: 201,
          entry: { progress: 12, status: 'reading' },
        },
        {
          mediaId: 102286,
          titles: ['Na Honjaman Level Up'],
          isNovel: true,
        },
      ],
    });
  });

  it.each([
    ['CURRENT', 'reading'],
    ['COMPLETED', 'completed'],
    ['PLANNING', 'planned'],
    ['DROPPED', 'dropped'],
    ['PAUSED', 'paused'],
    ['REPEATING', 'rereading'],
  ])('should read a %s entry as %s', async (stored, status) => {
    const requests = useFetchAnswering(
      json({
        data: {
          Media: {
            id: 1,
            chapters: null,
            mediaListEntry: { progress: 3, status: stored },
          },
        },
      }),
    );

    expect(await new AniListReadingList().findSeries(1, 'access')).toEqual({
      kind: 'answered',
      value: { mediaId: 1, entry: { progress: 3, status } },
    });
    expect(JSON.parse(requests[0].body).variables).toEqual({ mediaId: 1 });
  });

  it.each([
    { what: 'status', mediaListEntry: { progress: 3, status: 'SHELVED' } },
    { what: 'progress', mediaListEntry: { status: 'CURRENT' } },
  ])(
    'should not guess an entry whose $what it cannot read',
    async ({ mediaListEntry }) => {
      const media = {
        id: 1,
        chapters: null,
        title: { romaji: 'Solo Leveling' },
        synonyms: [],
        mediaListEntry,
      };
      useFetchAnswering(
        json({ data: { Media: media } }),
        json({ data: { Page: { media: [media] } } }),
      );

      expect(await new AniListReadingList().findSeries(1, 'access')).toEqual({
        kind: 'unavailable',
      });
      expect(await new AniListReadingList().search('Solo', 'access')).toEqual({
        kind: 'answered',
        value: [],
      });
    },
  );

  it('should read an entry without progress as not started', async () => {
    useFetchAnswering(
      json({
        data: {
          Media: {
            id: 1,
            chapters: null,
            mediaListEntry: { progress: null, status: 'PLANNING' },
          },
        },
      }),
    );

    expect(await new AniListReadingList().findSeries(1, 'access')).toEqual({
      kind: 'answered',
      value: { mediaId: 1, entry: { progress: 0, status: 'planned' } },
    });
  });

  it.each([
    ['reading', 'CURRENT'],
    ['completed', 'COMPLETED'],
  ] as const)(
    'should save a %s progress with the status %s',
    async (status, sent) => {
      const requests = useFetchAnswering(
        json({ data: { SaveMediaListEntry: { id: 9 } } }),
      );

      const answer = await new AniListReadingList().saveProgress(
        105398,
        { progress: 100, status },
        'access',
      );

      expect(answer.kind).toBe('answered');
      const { query, variables } = JSON.parse(requests[0].body);
      expect(query).toContain('SaveMediaListEntry');
      expect(variables).toEqual({
        mediaId: 105398,
        progress: 100,
        status: sent,
      });
    },
  );

  it.each`
    why                          | answer                                                         | kind
    ${'the session is refused'}  | ${json({ errors: [{ message: 'Unauthorized.' }] }, 401)}       | ${'session-expired'}
    ${'the token is invalid'}    | ${json({ errors: [{ message: 'Invalid token' }] }, 400)}       | ${'session-expired'}
    ${'the series is unknown'}   | ${json({ errors: [{ message: 'Not Found.' }] }, 404)}          | ${'rejected'}
    ${'the query is refused'}    | ${json({ errors: [{ message: 'validation' }] }, 400)}          | ${'rejected'}
    ${'the answer holds errors'} | ${json({ errors: [{ message: 'validation' }], data: null })}   | ${'rejected'}
    ${'it asks to slow down'}    | ${json({ errors: [{ message: 'Too Many Requests.' }] }, 429)}  | ${'unavailable'}
    ${'it is closed'}            | ${new Response('<html>temporarily disabled', { status: 403 })} | ${'unavailable'}
    ${'it breaks'}               | ${new Response('', { status: 500 })}                           | ${'unavailable'}
    ${'the answer is no JSON'}   | ${new Response('<html>Sign in to the Wi-Fi', { status: 200 })} | ${'unavailable'}
    ${'the network fails'}       | ${new TypeError('Failed to fetch')}                            | ${'unavailable'}
  `('should answer $kind when $why', async ({ answer, kind }) => {
    useFetchAnswering(answer);

    expect(await new AniListReadingList().findSeries(1, 'access')).toEqual({
      kind,
    });
  });

  it('should ask the reader to connect again when a session ends, because AniList renews none', async () => {
    const requests = useFetchAnswering();

    expect(await new AniListReadingList().renewSession()).toEqual({
      kind: 'session-expired',
    });
    expect(requests).toEqual([]);
  });
});
