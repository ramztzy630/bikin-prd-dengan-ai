import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { MAX_JSON_BYTES } from '../src/lib/server/http.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import {
  createProjectsHandlers,
  createProjectHandlers,
} from '../src/lib/server/projects-handlers.ts';
import { readFileSync } from 'node:fs';
import type { ProjectsRepo } from '../src/lib/server/projects-repo.ts';
import type { Project } from '../src/lib/types/api.ts';
import { middleware } from '../src/middleware.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_pg_and_supabase_raw_detail';
const BASE = 'http://localhost/api/projects';

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    user_id: USER_ID,
    name: 'Sample',
    idea: null,
    description: null,
    status: 'draft',
    workflow_viewport: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<ProjectsRepo> = {}): ProjectsRepo {
  return {
    list: async () => [project()],
    create: async () => project(),
    get: async () => project(),
    update: async (_userId, _id, patch) =>
      project({ name: patch.name ?? 'Sample' }),
    remove: async () => true,
    ...overrides,
  };
}

function withAuth(repo: ProjectsRepo) {
  return { requireUser: async () => ({ userId: USER_ID, repo }) };
}

function withNoAuth() {
  return {
    requireUser: async (): Promise<{ userId: string; repo: ProjectsRepo }> => {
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
  assert.ok(!text.includes(SENTINEL));
  assert.ok(!/supabase|postgres|pgrst|service_role/i.test(text));
}

describe('projects routes', () => {
  it('returns 401 with an envelope when there is no session', async () => {
    const { GET } = createProjectsHandlers(withNoAuth());
    const response = await GET(new Request(BASE));
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
  });

  it('rejects a wrong Content-Type with 415', async () => {
    const { POST } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ name: 'X' }),
      })
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNSUPPORTED_MEDIA_TYPE', 415);
  });

  it('rejects invalid JSON with 422', async () => {
    const { POST } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"name":',
      })
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('rejects a body over 256 KiB with 413', async () => {
    const { POST } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: `{"name":"${'x'.repeat(MAX_JSON_BYTES)}"}`,
      })
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'PAYLOAD_TOO_LARGE', 413);
  });

  it('lists projects with the contract shape and pagination', async () => {
    const { GET } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await GET(new Request(`${BASE}?limit=1&offset=0`));
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.ok(response.headers.get('x-request-id'));
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), ['nextOffset', 'projects']);
    assert.equal((body.projects as Project[]).length, 1);
    assert.equal(body.nextOffset, null);
  });

  it('rejects an invalid limit with 422', async () => {
    const { GET } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await GET(new Request(`${BASE}?limit=0`));
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('creates a project with 201 and Location', async () => {
    const { POST } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Sample' }),
      })
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('location'), `/api/projects/${PROJECT_ID}`);
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body), ['project']);
    assert.equal((body.project as Project).id, PROJECT_ID);
  });

  it('rejects unknown create fields with 422', async () => {
    const { POST } = createProjectsHandlers(withAuth(fakeRepo()));
    const response = await POST(
      new Request(BASE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Sample', user_id: USER_ID }),
      })
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('gets one project with the singular key', async () => {
    const { GET } = createProjectHandlers(withAuth(fakeRepo()));
    const response = await GET(new Request(`${BASE}/${PROJECT_ID}`), context);
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body), ['project']);
  });

  it('rejects a malformed project id with 400', async () => {
    const { GET } = createProjectHandlers(withAuth(fakeRepo()));
    const response = await GET(new Request(`${BASE}/not-a-uuid`), {
      params: Promise.resolve({ projectId: 'not-a-uuid' }),
    });
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 400);
  });

  it('patches a project and rejects unknown fields', async () => {
    const { PATCH } = createProjectHandlers(withAuth(fakeRepo()));

    const ok = await PATCH(
      new Request(`${BASE}/${PROJECT_ID}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Renamed' }),
      }),
      context
    );
    assert.equal(ok.status, 200);
    const okBody = JSON.parse(await ok.text()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(okBody), ['project']);

    const bad = await PATCH(
      new Request(`${BASE}/${PROJECT_ID}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Renamed', user_id: USER_ID }),
      }),
      context
    );
    const { text } = await envelope(bad);
    assertSafeError(bad, text, 'VALIDATION_ERROR', 422);
  });

  it('deletes a project with 204 and an empty body', async () => {
    const { DELETE } = createProjectHandlers(withAuth(fakeRepo()));
    const response = await DELETE(
      new Request(`${BASE}/${PROJECT_ID}`, { method: 'DELETE' }),
      context
    );
    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
    assert.ok(response.headers.get('x-request-id'));
  });

  it('maps raw DB errors to safe text in the response', async () => {
    const repo = fakeRepo({
      get: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
    });
    const { GET } = createProjectHandlers(withAuth(repo));
    const response = await GET(new Request(`${BASE}/${PROJECT_ID}`), context);
    const { text } = await envelope(response);
    assertSafeError(response, text, 'INTERNAL_ERROR', 500);
    assert.ok(!text.includes('XX000'));
  });
});

describe('route modules', () => {
  it('export only HTTP methods', () => {
    for (const file of [
      '../src/app/api/projects/route.ts',
      '../src/app/api/projects/[projectId]/route.ts',
    ]) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      const names = [...source.matchAll(/^export (async )?(function|const) (\w+)/gm)].map(
        (match) => match[3]
      );
      assert.ok(names.length > 0, `${file} exports nothing`);
      for (const name of names) {
        assert.ok(
          ['GET', 'POST', 'PATCH', 'DELETE'].includes(name),
          `${file} exports ${name}`
        );
      }
    }
  });
});

describe('middleware', () => {
  const saved = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };

  after(() => {
    if (saved.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url;
    if (saved.key === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = saved.key;
  });

  it('passes through without throwing when public env is missing', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const response = await middleware(new NextRequest('http://localhost/'));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('location'), null);
  });

  it('passes an unauthenticated request through without redirecting', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

    const response = await middleware(
      new NextRequest('http://localhost/dashboard')
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('location'), null);
  });
});
