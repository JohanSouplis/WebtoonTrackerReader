import { ListGrant } from '../domain/list-account';
import { ListAnswer } from '../domain/list-sync';
import { requestList } from './list-request';
import { isRecord } from '../../platform/gateways/untrusted-data';

const TOKEN_URL = 'https://myanimelist.net/v1/oauth2/token';

const grantOf = (body: unknown): ListGrant | undefined => {
  if (!isRecord(body)) {
    return undefined;
  }
  const {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: lifetime,
  } = body;
  return typeof accessToken === 'string' &&
    typeof refreshToken === 'string' &&
    typeof lifetime === 'number'
    ? { accessToken, refreshToken, lifetimeMs: lifetime * 1000 }
    : undefined;
};

export const requestMyAnimeListSession = (
  parameters: Readonly<Record<string, string>>,
): Promise<ListAnswer<ListGrant>> =>
  requestList(
    TOKEN_URL,
    { method: 'POST', body: new URLSearchParams(parameters) },
    grantOf,
  );
