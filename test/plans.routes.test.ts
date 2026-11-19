import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_JSON_BYTES } from '../src/lib/server/http.ts';
import { AI_LIMITS } from '../src/lib/server/limits.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import {
  createPlanGenerateHandlers,
  createPlanVersionHandlers,
  createPlansHandlers,
} from '../src/lib/server/plans.ts';
import type {
  PlanInsertRow,
  PlansRepo,
} from '../src/lib/server/plans-repo.ts';
import type { CioraClient } from '../src/lib/server/ciora.ts';
import type { Plan, PlanContent } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_raw_internal_detail';
const BASE = `http://localhost/api/projects/${PROJECT_ID}/plans`;
const GENERATE = `${BASE}/generate`;

const CONTENT: PlanContent = {
  title: 'To-do app',
  summary: 'A small app.',
  goals: ['Track tasks'],
  non_goals: [],
  target_users: ['Students'],
  features: [
    { key: 'tasks', title: 'Tasks', description: 'Manage.', priority: 'must' },
  ],
  phases: [
    {
      key: 'phase-1',
      name: 'Build',
      description: 'Build it.',
      tasks: [
        { key: 'task-1', title: 'Setup', description: 'Set up.', type: 'task' },
      ],
    },
  ],
  open_questions: [],
};

const VALID_OUTPUT = JSON.stringify({
  content: CONTENT,
  assumptions: ['Web app.'],
});

function makePlan(version: number): Plan {
  return {
    id: 'plan-1',
    project_id: PROJECT_ID,
    user_id: USER_ID,
    version,
    content: CONTENT,
    assumptions: ['Web app.'],
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function fakeRepo(overrides: Partial<PlansRepo> = {}): PlansRepo {
  return {
    projectExists: async () => true,
    getProject: async () => ({
      id: PROJECT_ID,
      name: 'To-do',
      idea: 'A to-do app',
      description: null,
    }),
    listRecentMessages: async () => [],
    list: async () => [
      {
        id: 'plan-1',
        project_id: PROJECT_ID,
        user_id: USER_ID,
        version: 1,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    getByVersion: async () => makePlan(1),
    getLatest: async () => null,
    getMaxVersion: async () => 0,
    insert: async (_userId, _projectId, row: PlanInsertRow) =>
      makePlan(row.version),
    ...overrides,
  };
}

function fakeCiora(reply = VALID_OUTPUT): CioraClient {
  return { complete: async () => reply };
}

function withAuth(
  repo: PlansRepo = fakeRepo(),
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
      repo: PlansRepo;
      checkRateLimit: () => Promise<void>;
      ciora: CioraClient;
    }> => {
      throw toApiError('UNAUTHORIZED');
    },
  };
}

const context = {
  params: Promise.resolve({ projectId: PROJECT_ID, version: '1' }),
};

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

describe('plans routes', () => {
  it('returns 401 with an envelope and requestId when there is no session', async () => {
    const { GET } = createPlansHandlers(withNoAuth());
    const response = await GET(new Request(BASE), context);
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
    assert.ok(!('retryAfterSeconds' in (JSON.parse(text).error as object)));
  });

  it('rejects a text/plain generate body with 415', async () => {
    const { POST } = createPlanGenerateHandlers(withAuth());
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({}),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNSUPPORTED_MEDIA_TYPE', 415);
  });

  it('rejects a generate body over 256 KiB with 413', async () => {
    const { POST } = createPlanGenerateHandlers(withAuth());
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: `{"instructions":"${'x'.repeat(MAX_JSON_BYTES)}"}`,
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'PAYLOAD_TOO_LARGE', 413);
  });

  it('rejects malformed JSON with 422', async () => {
    const { POST } = createPlanGenerateHandlers(withAuth());
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"instructions":',
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('returns 409 without a sentinel or retryAfterSeconds after two collisions', async () => {
    const repo = fakeRepo({
      insert: async () => {
        throw { code: '23505', message: SENTINEL };
      },
    });
    const { POST } = createPlanGenerateHandlers(withAuth(repo));
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      }),
      context
    );
    const { text, json } = await envelope(response);
    assertSafeError(response, text, 'CONFLICT', 409);
    assert.ok(!('retryAfterSeconds' in (json.error as object)));
  });

  it('returns a plan with the contract shape on success', async () => {
    const { POST } = createPlanGenerateHandlers(withAuth());
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ instructions: 'Be brief.' }),
      }),
      context
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 201);

    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body), ['plan']);

    const plan = body.plan as Plan;
    assert.deepEqual(Object.keys(plan).sort(), [
      'assumptions',
      'content',
      'created_at',
      'id',
      'project_id',
      'user_id',
      'version',
    ]);
    assert.equal(plan.version, 1);
    assert.deepEqual(plan.content, CONTENT);
  });

  it('lists plan versions with the summary shape', async () => {
    const { GET } = createPlansHandlers(withAuth());
    const response = await GET(new Request(BASE), context);
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    const body = JSON.parse(text) as { plans: Array<Record<string, unknown>> };
    assert.deepEqual(Object.keys(body), ['plans']);
    assert.deepEqual(Object.keys(body.plans[0]).sort(), [
      'created_at',
      'id',
      'project_id',
      'user_id',
      'version',
    ]);
  });

  it('rejects a malformed version with 400 and does not touch the repo', async () => {
    let called = false;
    const repo = fakeRepo({
      projectExists: async () => {
        called = true;
        return true;
      },
    });
    const { GET } = createPlanVersionHandlers(withAuth(repo));
    const response = await GET(
      new Request(`${BASE}/abc`),
      { params: Promise.resolve({ projectId: PROJECT_ID, version: 'abc' }) }
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 400);
    assert.equal(called, false);
  });

  it('rejects 4001-character instructions with 422 and never calls the provider', async () => {
    let called = false;
    const repo = fakeRepo();
    const ciora: CioraClient = {
      complete: async () => {
        called = true;
        return VALID_OUTPUT;
      },
    };
    const { POST } = createPlanGenerateHandlers(withAuth(repo, ciora));
    const response = await POST(
      new Request(GENERATE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ instructions: 'x'.repeat(4_001) }),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
    assert.equal(called, false);
  });

  it('gets one plan version by positive integer', async () => {
    const { GET } = createPlanVersionHandlers(withAuth());
    const response = await GET(
      new Request(`${BASE}/1`),
      context
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    const body = JSON.parse(text) as { plan: Plan };
    assert.equal(body.plan.version, 1);
    assert.deepEqual(body.plan.content, CONTENT);
  });
});

describe('plans route modules', () => {
  function exportsOf(relative: string): string[] {
    const source = readFileSync(new URL(relative, import.meta.url), 'utf8');
    return [
      ...source.matchAll(/^export (async )?(function|const) (\w+)/gm),
    ].map((match) => match[3]);
  }

  it('lists only GET in the plans route', () => {
    assert.deepEqual(
      exportsOf('../src/app/api/projects/[projectId]/plans/route.ts').sort(),
      ['GET']
    );
  });

  it('exports only POST and maxDuration in the generate route', () => {
    const source = readFileSync(
      new URL(
        '../src/app/api/projects/[projectId]/plans/generate/route.ts',
        import.meta.url
      ),
      'utf8'
    );
    assert.match(source, /^export const maxDuration = 90;$/m);

    assert.deepEqual(
      exportsOf(
        '../src/app/api/projects/[projectId]/plans/generate/route.ts'
      ).sort(),
      ['POST', 'maxDuration']
    );

    const literalMatch = source.match(/^export const maxDuration = (\d+);$/m);
    assert.ok(literalMatch);
    assert.equal(Number(literalMatch[1]), AI_LIMITS.maxDuration.plans);
  });

  it('lists only GET in the plan version route', () => {
    assert.deepEqual(
      exportsOf(
        '../src/app/api/projects/[projectId]/plans/[version]/route.ts'
      ).sort(),
      ['GET']
    );
  });
});
