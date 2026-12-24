type DiscordMessage = {
  readonly content?: string;
  readonly embeds?: readonly unknown[];
};

const WEBHOOK_VARIABLES = new Map([
  ['reports', 'DISCORD_REPORTS_WEBHOOK_URL'],
  ['proposals', 'DISCORD_PROPOSALS_WEBHOOK_URL'],
]);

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

const rateLimitedResponse = async (answer: Response): Promise<Response> => {
  const headers = new Headers();
  const retryAfter = answer.headers.get('Retry-After');
  if (retryAfter) {
    headers.set('Retry-After', retryAfter);
  }
  return new Response(await answer.text(), { status: 429, headers });
};

const forward = async (
  webhookUrl: string,
  message: DiscordMessage,
): Promise<Response> => {
  try {
    const answer = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...message, allowed_mentions: { parse: [] } }),
    });
    if (answer.status === 429) {
      return await rateLimitedResponse(answer);
    }
    return emptyResponse(answer.ok ? 204 : 502);
  } catch {
    return emptyResponse(502);
  }
};

export default {
  async fetch(request: Request): Promise<Response> {
    const channel = new URL(request.url).pathname.split('/').pop() ?? '';
    const webhookVariable = WEBHOOK_VARIABLES.get(channel);
    if (!webhookVariable) {
      return emptyResponse(404);
    }
    if (request.method !== 'POST') {
      return emptyResponse(405);
    }
    const webhookUrl = process.env[webhookVariable];
    if (!webhookUrl) {
      return emptyResponse(503);
    }
    const body: unknown = await request.json().catch(() => undefined);
    const message = parseMessage(body);
    return message ? forward(webhookUrl, message) : emptyResponse(400);
  },
};
