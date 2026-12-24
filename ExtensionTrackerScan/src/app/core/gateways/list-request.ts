import { ListAnswer, ListFailure } from '../domain/list-sync';

const TIMEOUT_MS = 20000;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const textsOf = (...values: unknown[]): string[] =>
  values
    .flat()
    .filter(
      (value): value is string => typeof value === 'string' && value !== '',
    );

export const totalOf = (chapters: unknown): number | undefined =>
  typeof chapters === 'number' && chapters > 0 ? chapters : undefined;

export const refusalOf = (status: number): ListFailure | undefined => {
  if (status === 401) {
    return { kind: 'session-expired' };
  }
  if (status === 403 || status === 429 || status >= 500) {
    return { kind: 'unavailable' };
  }
  return status >= 400 ? { kind: 'rejected' } : undefined;
};

export const requestList = async <T>(
  url: string,
  init: RequestInit,
  valueOf: (body: unknown) => T | undefined,
  failureOf: (
    status: number,
    body: unknown,
  ) => ListFailure | undefined = refusalOf,
): Promise<ListAnswer<T>> => {
  const response = await fetch(url, {
    ...init,
    credentials: 'omit',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => undefined);
  if (!response) {
    return { kind: 'unavailable' };
  }
  const body: unknown = await response.json().catch(() => undefined);
  const failure = failureOf(response.status, body);
  if (failure) {
    return failure;
  }
  const value = valueOf(body);
  return value === undefined
    ? { kind: 'unavailable' }
    : { kind: 'answered', value };
};
