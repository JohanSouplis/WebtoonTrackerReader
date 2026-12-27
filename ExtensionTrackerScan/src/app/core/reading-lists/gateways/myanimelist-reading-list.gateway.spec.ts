import { MyAnimeListReadingList } from './myanimelist-reading-list.gateway';
import {
  json,
  useFetchAnswering,
} from '../../platform/gateways/recorded-fetch.fixture';

describe('MyAnimeListReadingList', () => {
  it('should search the manga with the title and the session of the reader', async () => {
    const requests = useFetchAnswering(json({ data: [] }));

    await aList().search('Solo Leveling & Co', 'access');

    expect(requests).toEqual([
      {
        method: 'GET',
        url: 'https://api.myanimelist.net/v2/manga?q=Solo+Leveling+%26+Co&limit=10&nsfw=true&fields=alternative_titles%2Cnum_chapters%2Cmedia_type%2Cmy_list_status',
        headers: { authorization: 'Bearer access' },
        body: '',
      },
    ]);
  });

  it('should cut a title longer than the 64 characters MyAnimeList accepts', async () => {
    const requests = useFetchAnswering(json({ data: [] }));

    await aList().search(`${'a'.repeat(63)}🗡🗡`, 'access');

    expect(new URL(requests[0].url).searchParams.get('q')).toBe(
      `${'a'.repeat(63)}🗡`,
    );
  });

  it('should give every title, the kind, the chapters and the entry of the series found', async () => {
    useFetchAnswering(
      json({
        data: [
          {
            node: {
              id: 121496,
              title: 'Solo Leveling',
              alternative_titles: {
                synonyms: ['Na Honjaman Level Up'],
                en: '',
                ja: '나 혼자만 레벨업',
              },
              num_chapters: 201,
              media_type: 'manhwa',
              my_list_status: {
                status: 'on_hold',
                num_chapters_read: 12,
                is_rereading: false,
              },
            },
          },
          {
            node: {
              id: 2,
              title: 'Overlord',
              num_chapters: 0,
              media_type: 'light_novel',
            },
          },
          { node: { id: 3, title: 'Mushoku Tensei', media_type: 'novel' } },
        ],
      }),
    );

    expect(await aList().search('Solo Leveling', 'access')).toEqual({
      kind: 'answered',
      value: [
        {
          mediaId: 121496,
          titles: ['Solo Leveling', '나 혼자만 레벨업', 'Na Honjaman Level Up'],
          isNovel: false,
          totalChapters: 201,
          entry: { progress: 12, status: 'paused' },
        },
        { mediaId: 2, titles: ['Overlord'], isNovel: true },
        { mediaId: 3, titles: ['Mushoku Tensei'], isNovel: true },
      ],
    });
  });

  it.each([
    ['reading', false, 'reading'],
    ['completed', false, 'completed'],
    ['on_hold', false, 'paused'],
    ['dropped', false, 'dropped'],
    ['plan_to_read', false, 'planned'],
    ['completed', true, 'rereading'],
  ])(
    'should read a %s entry, reread %s, as %s',
    async (stored, isRereading, status) => {
      const requests = useFetchAnswering(
        json({
          id: 1,
          num_chapters: 0,
          my_list_status: {
            status: stored,
            num_chapters_read: 3,
            is_rereading: isRereading,
          },
        }),
      );

      expect(await aList().findSeries(1, 'access')).toEqual({
        kind: 'answered',
        value: { mediaId: 1, entry: { progress: 3, status } },
      });
      expect(requests[0].url).toBe(
        'https://api.myanimelist.net/v2/manga/1?fields=num_chapters%2Cmy_list_status',
      );
    },
  );

  it.each([
    { what: 'status', entry: { status: 'shelved', num_chapters_read: 3 } },
    { what: 'progress', entry: { status: 'reading' } },
  ])(
    'should not guess an entry whose $what it cannot read',
    async ({ entry }) => {
      useFetchAnswering(json({ id: 1, my_list_status: entry }));

      expect(await aList().findSeries(1, 'access')).toEqual({
        kind: 'unavailable',
      });
    },
  );

  it.each(['reading', 'completed'] as const)(
    'should save a %s progress on the entry of the series',
    async (status) => {
      const requests = useFetchAnswering(json({ status }));

      const answer = await aList().saveProgress(
        121496,
        { progress: 100, status },
        'access',
      );

      expect(answer.kind).toBe('answered');
      expect(requests).toEqual([
        {
          method: 'PATCH',
          url: 'https://api.myanimelist.net/v2/manga/121496/my_list_status',
          headers: {
            authorization: 'Bearer access',
            'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body: `status=${status}&num_chapters_read=100`,
        },
      ]);
    },
  );

  it.each`
    why                         | answer                                        | kind
    ${'the session is refused'} | ${json({ error: 'invalid_token' }, 401)}      | ${'session-expired'}
    ${'the series is unknown'}  | ${json({ error: 'not_found' }, 404)}          | ${'rejected'}
    ${'the title is too short'} | ${json({ message: 'invalid q' }, 400)}        | ${'rejected'}
    ${'it blocks the reader'}   | ${new Response('', { status: 403 })}          | ${'unavailable'}
    ${'it asks to slow down'}   | ${new Response('', { status: 429 })}          | ${'unavailable'}
    ${'it is down'}             | ${new Response('', { status: 503 })}          | ${'unavailable'}
    ${'the answer is no JSON'}  | ${new Response('<html>Sign in to the Wi-Fi')} | ${'unavailable'}
    ${'the network fails'}      | ${new TypeError('Failed to fetch')}           | ${'unavailable'}
  `('should answer $kind when $why', async ({ answer, kind }) => {
    useFetchAnswering(answer);

    expect(await aList().search('Solo Leveling', 'access')).toEqual({ kind });
  });

  it('should trade the refresh token for a new session', async () => {
    const requests = useFetchAnswering(
      json({
        token_type: 'Bearer',
        expires_in: 2678400,
        access_token: 'new-access',
        refresh_token: 'new-refresh',
      }),
    );

    expect(await aList().renewSession('refresh')).toEqual({
      kind: 'answered',
      value: {
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        lifetimeMs: 2678400000,
      },
    });
    expect(requests).toEqual([
      {
        method: 'POST',
        url: 'https://myanimelist.net/v1/oauth2/token',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: 'client_id=client&grant_type=refresh_token&refresh_token=refresh',
      },
    ]);
  });

  it.each`
    why                       | answer                                    | kind
    ${'the token is refused'} | ${json({ error: 'invalid_grant' }, 400)}  | ${'rejected'}
    ${'the client is wrong'}  | ${json({ error: 'invalid_client' }, 401)} | ${'session-expired'}
    ${'it is down'}           | ${new Response('', { status: 503 })}      | ${'unavailable'}
    ${'no token comes back'}  | ${json({ token_type: 'Bearer' })}         | ${'unavailable'}
  `(
    'should answer a renewal with $kind when $why',
    async ({ answer, kind }) => {
      useFetchAnswering(answer);

      expect(await aList().renewSession('refresh')).toEqual({ kind });
    },
  );
});

const aList = () => new MyAnimeListReadingList('client');
