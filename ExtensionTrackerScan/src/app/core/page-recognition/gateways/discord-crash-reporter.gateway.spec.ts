import { DiscordCrashReporter } from './discord-crash-reporter.gateway';

describe('DiscordCrashReporter', () => {
  it('should post the unparsed page to the crash report relay', async () => {
    const requests = useRelayAnswering({
      ok: true,
      status: 200,
      statusText: 'OK',
    });

    new DiscordCrashReporter().reportUnparsedPage(PAGE);
    await flush();

    expect(requests).toEqual([
      {
        url: expect.stringMatching(/^https:\/\/[^/]+\/api\/reports$/),
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content:
              '📢 **New scans known but not parsed correctly :**\n```https://mangapark.org/title/1/ch-102```\n      ```Demon Faction - Ch - MangaPark```\n      ```undefined```',
          }),
        },
      },
    ]);
  });

  it('should log the failure without rejecting when the relay answers an error', async () => {
    useRelayAnswering({ ok: false, status: 500, statusText: 'Server Error' });
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});

    new DiscordCrashReporter().reportUnparsedPage(PAGE);
    await flush();

    expect(errors.mock.calls).toEqual([
      ['Error when sending to discord', 'Server Error'],
      [
        'Error while sending to discord :',
        new Error('The crash report relay answered HTTP 500'),
      ],
    ]);
    errors.mockRestore();
  });
});

const PAGE = {
  pageTitle: 'Demon Faction - Ch - MangaPark',
  url: 'https://mangapark.org/title/1/ch-102',
};

const flush = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));

const useRelayAnswering = (
  response: Pick<Response, 'ok' | 'status' | 'statusText'>,
) => {
  const requests: { url: unknown; init: unknown }[] = [];
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async (url: unknown, init: unknown) => {
      requests.push({ url, init });
      return response;
    },
  });
  return requests;
};
