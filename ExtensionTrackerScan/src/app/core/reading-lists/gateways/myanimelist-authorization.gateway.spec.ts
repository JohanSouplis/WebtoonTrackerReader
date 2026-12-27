import { MyAnimeListAuthorization } from './myanimelist-authorization.gateway';
import {
  json,
  useFetchAnswering,
} from '../../platform/gateways/recorded-fetch.fixture';
import { REDIRECT, useSignIn } from './sign-in.fixture';

describe('MyAnimeListAuthorization', () => {
  it('should open the MyAnimeList sign-in and trade its code for a session', async () => {
    const opened = useSignIn(approved);
    const requests = useFetchAnswering(json(TOKENS));

    expect(await anAuthorization().authorize()).toEqual({
      kind: 'granted',
      grant: {
        accessToken: 'access',
        refreshToken: 'refresh',
        lifetimeMs: 2678400000,
      },
    });

    const signIn = new URL(opened[0].url);
    const { code_challenge, state, ...rest } = Object.fromEntries(
      signIn.searchParams,
    );
    expect(`${signIn.origin}${signIn.pathname}`).toBe(
      'https://myanimelist.net/v1/oauth2/authorize',
    );
    expect(rest).toEqual({
      response_type: 'code',
      client_id: 'client',
      code_challenge_method: 'plain',
      redirect_uri: REDIRECT,
    });
    expect(state).not.toBe('');
    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'POST', url: 'https://myanimelist.net/v1/oauth2/token' },
    ]);
    expect(Object.fromEntries(new URLSearchParams(requests[0].body))).toEqual({
      client_id: 'client',
      grant_type: 'authorization_code',
      code: 'granted-code',
      code_verifier: code_challenge,
      redirect_uri: REDIRECT,
    });
  });

  it('should prove each sign-in with a new secret of the length MyAnimeList accepts', async () => {
    const opened = useSignIn(approved);
    useFetchAnswering(json(TOKENS), json(TOKENS));

    await anAuthorization().authorize();
    await anAuthorization().authorize();

    const [first, second] = opened.map(({ url }) =>
      Object.fromEntries(new URL(url).searchParams),
    );
    expect(first['code_challenge']).toMatch(/^[\w.~-]{43,128}$/);
    expect(second['code_challenge']).not.toBe(first['code_challenge']);
    expect(second['state']).not.toBe(first['state']);
  });

  it.each`
    why                                 | redirect                                                 | kind
    ${'the reader closes the window'}   | ${new Error('The user did not approve access.')}         | ${'cancelled'}
    ${'the reader refuses'}             | ${`${REDIRECT}?error=access_denied`}                     | ${'cancelled'}
    ${'the answer is not for this one'} | ${`${REDIRECT}?code=granted-code&state=of-someone-else`} | ${'failed'}
    ${'the answer has no state'}        | ${`${REDIRECT}?code=granted-code`}                       | ${'failed'}
  `(
    'should ask for no session and tell the connection $kind when $why',
    async ({ redirect, kind }) => {
      useSignIn(() => redirect);
      const requests = useFetchAnswering(json(TOKENS));

      expect(await anAuthorization().authorize()).toEqual({ kind });
      expect(requests).toEqual([]);
    },
  );

  it('should tell the connection failed when no code comes back', async () => {
    useSignIn(
      (signIn) => `${REDIRECT}?state=${signIn.searchParams.get('state')}`,
    );

    expect(await anAuthorization().authorize()).toEqual({ kind: 'failed' });
  });

  it.each`
    why                      | answer
    ${'the code is refused'} | ${json({ error: 'invalid_grant' }, 400)}
    ${'the network fails'}   | ${new TypeError('Failed to fetch')}
    ${'a token is missing'}  | ${json({ access_token: 'access', expires_in: 3600 })}
  `('should tell the connection failed when $why', async ({ answer }) => {
    useSignIn(approved);
    useFetchAnswering(answer);

    expect(await anAuthorization().authorize()).toEqual({ kind: 'failed' });
  });
});

const TOKENS = {
  token_type: 'Bearer',
  expires_in: 2678400,
  access_token: 'access',
  refresh_token: 'refresh',
};

const anAuthorization = () => new MyAnimeListAuthorization('client');

const approved = (signIn: URL): string =>
  `${REDIRECT}?code=granted-code&state=${signIn.searchParams.get('state')}`;
