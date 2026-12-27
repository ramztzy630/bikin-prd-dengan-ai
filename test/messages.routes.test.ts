import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_JSON_BYTES } from '../src/lib/server/http.ts';
import { AI_LIMITS } from '../src/lib/server/limits.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import { createMessagesHandlers } from '../src/lib/server/messages.ts';
import type {
  MessagesRepo,
  MessageInsertRow,
} from '../src/lib/server/messages-repo.ts';
import type { CioraClient } from '../src/lib/server/ciora.ts';
import type { MessageRole, ProjectMessage } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_raw_internal_detail';
const BASE = `http://localhost/api/projects/${PROJECT_ID}/messages`;

function message(
  role: MessageRole,
  content: string,
  id: string
): ProjectMessage {
  return {
    id,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    role,
    content,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function fakeRepo(overrides: Partial<MessagesRepo> = {}): MessagesRepo {
  return {
    getProject: async () => ({ name: 'Kasir', idea: 'Kasir warung', description: 'Template: SaaS.' }),
    projectExists: async () => true,
    list: async () => [message('user', 'hello', 'a')],
    listRecent: async () => [],
    insert: async (_userId, _projectId, rows: MessageInsertRow[]) => ({
      userMessage: message('user', rows[0].content, 'u'),
      assistantMessage: message('assistant', rows[1].content, 'a'),
    }),
    ...overrides,
  };
}

function fakeCiora(reply = 'A plan reply'): CioraClient {
  return { complete: async () => reply };
}

function withAuth(
  repo: MessagesRepo = fakeRepo(),
  ciora: CioraClient = fakeCiora()
) {
  return {
    resolve: async () => ({
      userId: USER_ID,
      repo,
      checkRateLimit: async () => {},
      ciora,
    }),
  };
}

function withNoAuth() {
  return {
    resolve: async (): Promise<{
      userId: string;
      repo: MessagesRepo;
      checkRateLimit: () => Promise<void>;
      ciora: CioraClient;
    }> => {
      throw toApiError('UNAUTHORIZED');
    },
  };
}

const context = { params: Promise.resolve({ projectId: PROJECT_ID }) };

async function envelope(response: Response) {
  const text = await response.text();
  return { text, json: JSON.parse(text) as Record<string, unknown> };
}

function assertSafeError(
  response: Response,
  text: string,
  code: string,
  status: number
) {
  assert.equal(response.status, status);
  const parsed = JSON.parse(text) as {
    error: { code: string; requestId: string; message: string };
  };
  assert.equal(parsed.error.code, code);
  assert.equal(typeof parsed.error.requestId, 'string');
  assert.ok(parsed.error.requestId.length > 0);
  assert.equal(response.headers.get('x-request-id'), parsed.error.requestId);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(!text.includes(SENTINEL));
  assert.ok(!/supabase|postgres|pgrst|service_role/i.test(text));
}

describe('messages routes', () => {
  it('returns 401 with an envelope and requestId when there is no session', async () => {
    const { GET } = createMessagesHandlers(withNoAuth());
    const response = await GET(new Request(BASE), context);
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
    assert.ok(!('retryAfterSeconds' in (JSON.parse(text).error as object)));
  });

  it('rejects a wrong Content-Type with 415', async () => {
    const { POST } = createMessagesHandlers(withAuth());
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ content: 'hello' }),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNSUPPORTED_MEDIA_TYPE', 415);
  });

  it('rejects a body over 256 KiB with 413', async () => {
    const { POST } = createMessagesHandlers(withAuth());
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: `{"content":"${'x'.repeat(MAX_JSON_BYTES)}"}`,
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'PAYLOAD_TOO_LARGE', 413);
  });

  it('rejects malformed JSON with 422', async () => {
    const { POST } = createMessagesHandlers(withAuth());
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"content":',
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('lists messages with the contract shape', async () => {
    const { GET } = createMessagesHandlers(withAuth());
    const response = await GET(new Request(`${BASE}?limit=1`), context);
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body), ['messages']);
    assert.ok(Array.isArray(body.messages));
  });

  it('sends a message and returns both persisted rows with the contract shape', async () => {
    const { POST } = createMessagesHandlers(withAuth());
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: '  Build a to-do app  ' }),
      }),
      context
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 201);
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), [
      'assistantMessage',
      'userMessage',
    ]);
    const userMessage = body.userMessage as ProjectMessage;
    const assistantMessage = body.assistantMessage as ProjectMessage;
    assert.deepEqual(Object.keys(userMessage).sort(), [
      'content',
      'created_at',
      'id',
      'project_id',
      'role',
      'user_id',
    ]);
    assert.equal(userMessage.role, 'user');
    assert.equal(userMessage.content, 'Build a to-do app');
    assert.equal(assistantMessage.role, 'assistant');
  });

  it('never leaks a sentinel or retryAfterSeconds in error bodies', async () => {
    const repo = fakeRepo({
      list: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
      projectExists: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
    });
    const { GET } = createMessagesHandlers(withAuth(repo));
    const response = await GET(new Request(BASE), context);
    const { text, json } = await envelope(response);
    assertSafeError(response, text, 'INTERNAL_ERROR', 500);
    assert.ok(!('retryAfterSeconds' in (json.error as object)));
  });
});

describe('messages route module', () => {
  it('exports only GET, POST, and maxDuration as the literal 60', () => {
    const source = readFileSync(
      new URL(
        '../src/app/api/projects/[projectId]/messages/route.ts',
        import.meta.url
      ),
      'utf8'
    );

    assert.match(source, /^export const maxDuration = 60;$/m);

    const names = [
      ...source.matchAll(/^export (async )?(function|const) (\w+)/gm),
    ].map((match) => match[3]);
    assert.deepEqual(names.sort(), ['GET', 'POST', 'maxDuration']);

    const literalMatch = source.match(/^export const maxDuration = (\d+);$/m);
    assert.ok(literalMatch);
    assert.equal(Number(literalMatch[1]), AI_LIMITS.maxDuration.messages);
  });
});
