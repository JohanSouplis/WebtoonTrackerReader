import { DiscordWebsiteProposal } from './discord-website-proposal.gateway';

describe('DiscordWebsiteProposal', () => {
  it('should post the proposed website to the proposal relay', async () => {
    const requests = useRelayAnswering({
      ok: true,
      status: 200,
      statusText: 'OK',
    });

    await new DiscordWebsiteProposal().propose('example-scans.com');

    expect(requests).toEqual([
      {
        url: expect.stringMatching(/^https:\/\/[^/]+\/api\/proposals$/),
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: '📢 **New website proposed :**\n```example-scans.com```',
          }),
        },
      },
    ]);
  });

  it('should reject when the relay answers an error', async () => {
    useRelayAnswering({ ok: false, status: 500, statusText: 'Server Error' });

    await expect(
      new DiscordWebsiteProposal().propose('example-scans.com'),
    ).rejects.toThrow('The proposal relay answered HTTP 500');
  });
});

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
