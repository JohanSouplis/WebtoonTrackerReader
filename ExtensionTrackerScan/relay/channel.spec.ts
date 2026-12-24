import relay from './api/[channel]';

describe('Message relay', () => {
  it.each([
    ['reports', 'New report'],
    ['proposals', 'New proposal'],
  ])(
    'should open an issue in the private repository for a message of the %s channel',
    async (channel, title) => {
      const requests = useGitHubAnswering(createdIssue());

      const response = await post(channel, { content: 'New website' });

      expect(response.status).toBe(204);
      expect(await response.text()).toBe('');
      expect(requests).toEqual([
        {
          url: 'https://api.github.com/repos/someone/messages/issues',
          method: 'POST',
          headers: {
            Authorization: 'Bearer fake-token',
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
            'User-Agent': 'scan-tracker-relay',
          },
          body: {
            title,
            labels: [channel],
            body: '```json\n{\n  "content": "New website"\n}\n```',
          },
        },
      ]);
    },
  );

  it('should keep only the content and the embeds when the message holds more', async () => {
    const requests = useGitHubAnswering(createdIssue());

    await post('reports', {
      content: 'Hello',
      embeds: [{ title: 'Daily digest' }],
      username: 'Someone else',
      title: 'Another title',
      labels: ['urgent'],
      allowed_mentions: { parse: [] },
    });

    expect(requests.map(({ body }) => body)).toEqual([
      {
        title: 'New report',
        labels: ['reports'],
        body: [
          '```json',
          '{',
          '  "content": "Hello",',
          '  "embeds": [',
          '    {',
          '      "title": "Daily digest"',
          '    }',
          '  ]',
          '}',
          '```',
        ].join('\n'),
      },
    ]);
  });

  it('should open an issue for a message that only has embeds', async () => {
    const requests = useGitHubAnswering(createdIssue());

    const response = await post('reports', { embeds: ['Digest'] });

    expect(response.status).toBe(204);
    expect(requests.map(({ body }) => body)).toEqual([
      {
        title: 'New report',
        labels: ['reports'],
        body: '```json\n{\n  "embeds": [\n    "Digest"\n  ]\n}\n```',
      },
    ]);
  });

  it('should keep the text of a stranger inside the code block when it tries to close it', async () => {
    const requests = useGitHubAnswering(createdIssue());

    await post('reports', {
      content: 'Hello\n```\n@someone\r\n# Title',
      embeds: ['\n```\n@someone', { '\n```\n@someone': '\n~~~\n' }],
    });

    expect(requests.map(({ body }) => body)).toEqual([
      {
        title: 'New report',
        labels: ['reports'],
        body: [
          '```json',
          '{',
          '  "content": "Hello\\n```\\n@someone\\r\\n# Title",',
          '  "embeds": [',
          '    "\\n```\\n@someone",',
          '    {',
          '      "\\n```\\n@someone": "\\n~~~\\n"',
          '    }',
          '  ]',
          '}',
          '```',
        ].join('\n'),
      },
    ]);
  });

  it.each(['unknown', 'constructor', '__proto__', ''])(
    'should answer 404 when the channel is "%s"',
    async (channel) => {
      const requests = useGitHubAnswering(createdIssue());

      const response = await post(channel, { content: 'Hello' });

      expect(response.status).toBe(404);
      expect(requests).toEqual([]);
    },
  );

  it('should answer 405 when the request is not a POST', async () => {
    const requests = useGitHubAnswering(createdIssue());

    const response = await relay.fetch(
      new Request('https://relay.example/api/reports'),
    );

    expect(response.status).toBe(405);
    expect(requests).toEqual([]);
  });

  it.each(['MESSAGES_REPOSITORY', 'MESSAGES_GITHUB_TOKEN'])(
    'should answer 503 when %s is not configured',
    async (variable) => {
      const requests = useGitHubAnswering(createdIssue());
      delete process.env[variable];

      const response = await post('reports', { content: 'Hello' });

      expect(response.status).toBe(503);
      expect(requests).toEqual([]);
    },
  );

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
    const requests = useGitHubAnswering(createdIssue());

    const response = await postText('reports', body);

    expect(response.status).toBe(400);
    expect(requests).toEqual([]);
  });

  it('should open an issue when the serialized message has 20000 characters', async () => {
    const requests = useGitHubAnswering(createdIssue());

    const response = await post('reports', messageSerializedTo(20000));

    expect(response.status).toBe(204);
    expect(requests).toHaveLength(1);
  });

  it('should answer 413 when the serialized message has more than 20000 characters', async () => {
    const requests = useGitHubAnswering(createdIssue());

    const response = await post('reports', messageSerializedTo(20001));

    expect(response.status).toBe(413);
    expect(requests).toEqual([]);
  });

  it.each([429, 403])(
    'should answer 429 with the delay GitHub asks for when it rate limits with a %i',
    async (status) => {
      useGitHubAnswering(
        new Response('GitHub detail', {
          status,
          headers: { 'Retry-After': '3' },
        }),
      );

      const response = await post('reports', { content: 'Hello' });

      expect(response.status).toBe(429);
      expect(response.headers.get('Retry-After')).toBe('3');
      expect(await response.text()).toBe('');
    },
  );

  it('should answer 429 without a delay when GitHub rate limits without giving one', async () => {
    useGitHubAnswering(new Response('GitHub detail', { status: 429 }));

    const response = await post('reports', { content: 'Hello' });

    expect(response.status).toBe(429);
    expect(response.headers.has('Retry-After')).toBe(false);
  });

  it.each([401, 403, 404, 422, 500])(
    'should answer 502 without telling or logging any detail when GitHub answers %i',
    async (status) => {
      const logs = recordLogs();
      useGitHubAnswering(new Response('GitHub detail', { status }));

      const response = await post('reports', { content: 'Hello' });

      expect(response.status).toBe(502);
      expect(await response.text()).toBe('');
      expect(logs).toEqual([]);
    },
  );

  it('should answer 502 without telling or logging any detail when GitHub cannot be reached', async () => {
    const logs = recordLogs();
    useGitHubFailing(new TypeError('Failed to fetch with fake-token'));

    const response = await post('reports', { content: 'Hello' });

    expect(response.status).toBe(502);
    expect(await response.text()).toBe('');
    expect(logs).toEqual([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
});

const createdIssue = (): Response =>
  new Response('{"number":1}', { status: 201 });

const messageSerializedTo = (length: number) => {
  const emptyMessageLength = '{\n  "content": ""\n}'.length;
  return { content: 'x'.repeat(length - emptyMessageLength) };
};

const postText = (channel: string, body: string): Promise<Response> =>
  relay.fetch(
    new Request(`https://relay.example/api/${channel}`, {
      method: 'POST',
      body,
    }),
  );

const post = (channel: string, message: object): Promise<Response> =>
  postText(channel, JSON.stringify(message));

const recordLogs = (): unknown[] => {
  const logs: unknown[] = [];
  (['log', 'info', 'warn', 'error'] as const).forEach((level) =>
    jest.spyOn(console, level).mockImplementation((...log) => {
      logs.push(log);
    }),
  );
  return logs;
};

const useMessagesRepository = (): void => {
  process.env['MESSAGES_REPOSITORY'] = 'someone/messages';
  process.env['MESSAGES_GITHUB_TOKEN'] = 'fake-token';
};

const useGitHubAnswering = (response: Response) => {
  useMessagesRepository();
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

const useGitHubFailing = (error: Error): void => {
  useMessagesRepository();
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => {
      throw error;
    },
  });
};
