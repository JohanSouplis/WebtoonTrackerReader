export type RecordedRequest = {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
};

type Answer = Response | Error;

const recordOf = (request: Request, body: string): RecordedRequest => ({
  method: request.method,
  url: request.url,
  headers: Object.fromEntries(request.headers),
  body,
});

export const useFetchAnswering = (...answers: Answer[]): RecordedRequest[] => {
  const requests: RecordedRequest[] = [];
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async (url: string, init?: RequestInit) => {
      const request = new Request(url, init);
      requests.push(recordOf(request, await request.text()));
      const answer = answers.shift();
      if (!answer || answer instanceof Error) {
        throw answer ?? new TypeError('Failed to fetch');
      }
      return answer;
    },
  });
  return requests;
};

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });
