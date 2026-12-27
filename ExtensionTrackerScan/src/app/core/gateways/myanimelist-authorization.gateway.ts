import {
  AuthorizationAnswer,
  ListAuthorizationPort,
} from '../ports/list-authorization.port';
import { signIn } from './chrome-sign-in';
import { requestMyAnimeListSession } from './myanimelist-session';

const AUTHORIZE_URL = 'https://myanimelist.net/v1/oauth2/authorize';

const randomText = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export class MyAnimeListAuthorization implements ListAuthorizationPort {
  constructor(private readonly clientId: string) {}

  async authorize(): Promise<AuthorizationAnswer> {
    const verifier = randomText();
    const state = randomText();
    const redirectUri = chrome.identity.getRedirectURL();
    const parameters = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      code_challenge: verifier,
      code_challenge_method: 'plain',
      state,
      redirect_uri: redirectUri,
    });
    const answer = await signIn(`${AUTHORIZE_URL}?${parameters}`);
    if (answer.kind !== 'answered') {
      return answer;
    }
    const code = answer.parameters.get('code');
    if (!code || answer.parameters.get('state') !== state) {
      return { kind: 'failed' };
    }
    const session = await requestMyAnimeListSession({
      client_id: this.clientId,
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    });
    return session.kind === 'answered'
      ? { kind: 'granted', grant: session.value }
      : { kind: 'failed' };
  }
}
