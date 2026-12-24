import relay from './api/[channel]';

describe('Discord relay', () => {
  it.each([
    ['reports', 'https://discord.example/reports'],
    ['proposals', 'https://discord.example/proposals'],
  ])(
    'should post a message to the webhook of the %s channel',
    async (channel, webhookUrl) => {
      const requests = useDiscordAnswering(new Response(null, { status: 204 }));

      const response = await post(channel, { content: 'New website' });

      expect(response.status).toBe(204);
      expect(await response.text()).toBe('');
      expect(requests).toEqual([
        {
          url: webhookUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: { content: 'New website', allowed_mentions: { parse: [] } },
        },
      ]);
    },
  );

  it('should forward only the content and the embeds, without any mention, when the message asks for more', async () => {
    const requests = useDiscordAnswering(new Response(null, { status: 204 }));

    await post('reports', {
      content: '@everyone',
      embeds: [{ title: 'Daily digest' }],
      username: 'Someone else',
      avatar_url: 'https://images.example/avatar.png',
      allowed_mentions: { parse: ['everyone'] },
    });

    expect(requests.map(({ body }) => body)).toEqual([
      {
        content: '@everyone',
        embeds: [{ title: 'Daily digest' }],
        allowed_mentions: { parse: [] },
      },
    ]);
  });

  it('should forward a message that only has embeds', async () => {
    const requests = useDiscordAnswering(new Response(null, { status: 204 }));

    const response = await post('reports', { embeds: [{ title: 'Digest' }] });

    expect(response.status).toBe(204);
    expect(requests.map(({ body }) => body)).toEqual([
      { embeds: [{ title: 'Digest' }], allowed_mentions: { parse: [] } },
    ]);
  });

  it.each(['unknown', 'constructor', '__proto__', ''])(
    'should answer 404 when the channel is "%s"',
    async (channel) => {
      const requests = useDiscordAnswering(new Response(null, { status: 204 }));

      const response = await post(channel, { content: 'Hello' });

      expect(response.status).toBe(404);
      expect(requests).toEqual([]);
    },
  );

  it('should answer 405 when the request is not a POST', async () => {
    const requests = useDiscordAnswering(new Response(null, { status: 204 }));

    const response = await relay.fetch(
      new Request('https://relay.example/api/reports'),
    );

    expect(response.status).toBe(405);
    expect(requests).toEqual([]);
  });

  it('should answer 503 when the webhook address of the channel is not configured', async () => {
    const requests = useDiscordAnswering(new Response(null, { status: 204 }));
    delete process.env['DISCORD_REPORTS_WEBHOOK_URL'];

    const response = await post('reports', { content: 'Hello' });

    expect(response.status).toBe(503);
    expect(requests).toEqual([]);
  });

  it.each([
    ['not JSON', 'not json'],
    ['null', 'null'],
    ['a string', '"content"'],
    ['an array', '[{"content":"Hello"}]'],
    ['an object without content or embeds', '{"username":"Someone"}'],
    ['an empty content', '{"content":""}'],
    ['a content that is not a string', '{"content":42}'],
    ['an empty list of embeds', '{"embeds":[]}'],
    ['embeds that are not a list', '{"embeds":{"title":"Digest"}}'],
  ])('should answer 400 when the body is %s', async (_, body) => {
    const requests = useDiscordAnswering(new Response(null, { status: 204 }));

    const response = await postText('reports', body);

    expect(response.status).toBe(400);
    expect(requests).toEqual([]);
  });

  it('should keep the delay Discord asks for when it rate limits', async () => {
    useDiscordAnswering(
      new Response('{"retry_after":2.5,"global":false}', {
        status: 429,
        headers: { 'Retry-After': '3' },
      }),
    );

    const response = await post('reports', { content: 'Hello' });

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('3');
    expect(await response.json()).toEqual({ retry_after: 2.5, global: false });
  });

  it.each([400, 401, 404, 500])(
    'should answer 502 without any detail when Discord answers %i',
    async (status) => {
      useDiscordAnswering(
        new Response('Error on https://discord.example/reports', { status }),
      );

      const response = await post('reports', { content: 'Hello' });

      expect(response.status).toBe(502);
      expect(await response.text()).toBe('');
    },
  );

  it('should answer 502 without telling or logging the webhook address when Discord cannot be reached', async () => {
    useDiscordFailing(
      new TypeError('Failed to fetch https://discord.example/reports'),
    );
    const logs = (['log', 'info', 'warn', 'error'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => {}),
    );

    const response = await post('reports', { content: 'Hello' });

    expect(response.status).toBe(502);
    expect(await response.text()).toBe('');
    expect(logs.flatMap((log) => log.mock.calls)).toEqual([]);
    logs.forEach((log) => log.mockRestore());
  });
});

const postText = (channel: string, body: string): Promise<Response> =>
  relay.fetch(
    new Request(`https://relay.example/api/${channel}`, {
      method: 'POST',
      body,
    }),
  );

const post = (channel: string, message: object): Promise<Response> =>
  postText(channel, JSON.stringify(message));

const useWebhookAddresses = (): void => {
  process.env['DISCORD_REPORTS_WEBHOOK_URL'] =
    'https://discord.example/reports';
  process.env['DISCORD_PROPOSALS_WEBHOOK_URL'] =
    'https://discord.example/proposals';
};

const useDiscordAnswering = (response: Response) => {
  useWebhookAddresses();
  const requests: {
    url: unknown;
    method: unknown;
    headers: unknown;
    body: unknown;
  }[] = [];
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async (url: unknown, init: RequestInit) => {
      requests.push({
        url,
        method: init.method,
        headers: init.headers,
        body: JSON.parse(String(init.body)),
      });
      return response;
    },
  });
  return requests;
};

const useDiscordFailing = (error: Error): void => {
  useWebhookAddresses();
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => {
      throw error;
    },
  });
};
