type DiscordMessage = {
  readonly content?: string;
  readonly embeds?: readonly unknown[];
};

type Issue = {
  readonly title: string;
  readonly labels: readonly string[];
  readonly body: string;
};

const ISSUE_TITLES = new Map([
  ['reports', 'New report'],
  ['proposals', 'New proposal'],
]);

const MAX_MESSAGE_LENGTH = 20000;

const emptyResponse = (status: number): Response =>
  new Response(null, { status });

const parseMessage = (body: unknown): DiscordMessage | undefined => {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  const content =
    'content' in body && typeof body.content === 'string' && body.content
      ? body.content
      : undefined;
  const embeds =
    'embeds' in body && Array.isArray(body.embeds) && body.embeds.length > 0
      ? body.embeds
      : undefined;
  return content || embeds ? { content, embeds } : undefined;
};

const openIssue = async (
  repository: string,
  token: string,
  issue: Issue,
): Promise<Response> => {
  try {
    const answer = await fetch(
      `https://api.github.com/repos/${repository}/issues`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
          'User-Agent': 'scan-tracker-relay',
        },
        body: JSON.stringify(issue),
      },
    );
    const retryAfter = answer.headers.get('Retry-After');
    if (answer.status === 429 || (answer.status === 403 && retryAfter)) {
      return new Response(null, {
        status: 429,
        headers: retryAfter ? { 'Retry-After': retryAfter } : {},
      });
    }
    return emptyResponse(answer.ok ? 204 : 502);
  } catch {
    return emptyResponse(502);
  }
};

export default {
  async fetch(request: Request): Promise<Response> {
    const channel = new URL(request.url).pathname.split('/').pop() ?? '';
    const title = ISSUE_TITLES.get(channel);
    if (!title) {
      return emptyResponse(404);
    }
    if (request.method !== 'POST') {
      return emptyResponse(405);
    }
    const repository = process.env['MESSAGES_REPOSITORY'];
    const token = process.env['MESSAGES_GITHUB_TOKEN'];
    if (!repository || !token) {
      return emptyResponse(503);
    }
    const body: unknown = await request.json().catch(() => undefined);
    const message = parseMessage(body);
    if (!message) {
      return emptyResponse(400);
    }
    const serializedMessage = JSON.stringify(message, null, 2);
    if (serializedMessage.length > MAX_MESSAGE_LENGTH) {
      return emptyResponse(413);
    }
    return openIssue(repository, token, {
      title,
      labels: [channel],
      body: `\`\`\`json\n${serializedMessage}\n\`\`\``,
    });
  },
};
