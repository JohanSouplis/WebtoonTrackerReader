import {
  AuthorizationAnswer,
  ListAuthorizationPort,
} from '../../ports/list-authorization.port';

export class InMemoryListAuthorization implements ListAuthorizationPort {
  constructor(
    private readonly answer: AuthorizationAnswer = {
      kind: 'granted',
      grant: { accessToken: 'granted-access', lifetimeMs: 60 * 60 * 1000 },
    },
  ) {}

  async authorize(): Promise<AuthorizationAnswer> {
    return this.answer;
  }
}
