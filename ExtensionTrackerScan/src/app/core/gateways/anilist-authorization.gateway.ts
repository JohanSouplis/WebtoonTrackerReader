import {
  AuthorizationAnswer,
  ListAuthorizationPort,
} from '../ports/list-authorization.port';
import { signIn } from './chrome-sign-in';

const AUTHORIZE_URL = 'https://anilist.co/api/v2/oauth/authorize';

export class AniListAuthorization implements ListAuthorizationPort {
  constructor(private readonly clientId: string) {}

  async authorize(): Promise<AuthorizationAnswer> {
    const parameters = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'token',
    });
    const answer = await signIn(`${AUTHORIZE_URL}?${parameters}`);
    if (answer.kind !== 'answered') {
      return answer;
    }
    const accessToken = answer.parameters.get('access_token');
    const lifetime = Number(answer.parameters.get('expires_in'));
    return accessToken && lifetime > 0
      ? {
          kind: 'granted',
          grant: { accessToken, lifetimeMs: lifetime * 1000 },
        }
      : { kind: 'failed' };
  }
}
