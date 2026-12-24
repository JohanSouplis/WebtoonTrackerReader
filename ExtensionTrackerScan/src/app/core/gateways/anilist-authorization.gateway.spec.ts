import { AniListAuthorization } from './anilist-authorization.gateway';
import { REDIRECT, useSignIn } from './sign-in.fixture';

describe('AniListAuthorization', () => {
  it('should open the AniList sign-in for the client and keep the session it grants', async () => {
    const opened = useSignIn(
      () =>
        `${REDIRECT}#access_token=eyJ0.abc&token_type=Bearer&expires_in=31536000`,
    );

    expect(await new AniListAuthorization('12345').authorize()).toEqual({
      kind: 'granted',
      grant: { accessToken: 'eyJ0.abc', lifetimeMs: 31536000000 },
    });
    expect(opened).toEqual([
      {
        url: 'https://anilist.co/api/v2/oauth/authorize?client_id=12345&response_type=token',
        interactive: true,
      },
    ]);
  });

  it.each`
    why                                   | redirect                                                                                      | kind
    ${'the reader closes the window'}     | ${new Error('The user did not approve access.')}                                              | ${'cancelled'}
    ${'the reader refuses on the page'}   | ${`${REDIRECT}?error=access_denied&error_description=The+resource+owner+denied+the+request.`} | ${'cancelled'}
    ${'the page does not load'}           | ${new Error('Authorization page could not be loaded.')}                                       | ${'failed'}
    ${'AniList does not know the client'} | ${`${REDIRECT}?error=invalid_client`}                                                         | ${'failed'}
    ${'no token comes back'}              | ${`${REDIRECT}#expires_in=31536000`}                                                          | ${'failed'}
    ${'the token has no life'}            | ${`${REDIRECT}#access_token=eyJ0.abc`}                                                        | ${'failed'}
  `(
    'should tell the connection $kind when $why',
    async ({ redirect, kind }) => {
      useSignIn(() => redirect);

      expect(await new AniListAuthorization('12345').authorize()).toEqual({
        kind,
      });
    },
  );
});
