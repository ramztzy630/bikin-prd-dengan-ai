import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePlan,
  getPlanVersion,
  listPlans,
} from '../src/lib/server/plans.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import type {
  PlanInsertRow,
  PlansRepo,
} from '../src/lib/server/plans-repo.ts';
import type { CioraClient } from '../src/lib/server/ciora.ts';
import type { Plan, PlanContent } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_provider_raw_detail';

const CONTENT: PlanContent = {
  title: 'To-do app',
  summary: 'A small app.',
  goals: ['Track tasks'],
  non_goals: ['Mobile apps'],
  target_users: ['Students'],
  features: [
    { key: 'tasks', title: 'Tasks', description: 'Manage tasks.', priority: 'must' },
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
  open_questions: ['Which platform?'],
};

const VALID_OUTPUT = JSON.stringify({
  content: CONTENT,
  assumptions: ['The user wants a web app.'],
});

function makePlan(version: number): Plan {
  return {
    id: `plan-${version}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    version,
    content: CONTENT,
    assumptions: ['The user wants a web app.'],
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

interface State {
  max: number;
}

interface CallLog {
  order: string[];
  inserted: PlanInsertRow[];
}

function newLog(): CallLog {
  return { order: [], inserted: [] };
}

function fakeRepo(
  log: CallLog,
  state: State,
  overrides: Partial<PlansRepo> = {}
): PlansRepo {
  return {
    projectExists: async () => {
      log.order.push('projectExists');
      return true;
    },
    getProject: async () => {
      log.order.push('getProject');
      return {
        id: PROJECT_ID,
        name: 'To-do',
        idea: 'A to-do app',
        description: null,
      };
    },
    listRecentMessages: async () => {
      log.order.push('listRecentMessages');
      return [];
    },
    list: async () => {
      log.order.push('list');
      return [
        {
          id: 'plan-2',
          project_id: PROJECT_ID,
          user_id: USER_ID,
          version: 2,
          created_at: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'plan-1',
          project_id: PROJECT_ID,
          user_id: USER_ID,
          version: 1,
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ];
    },
    getByVersion: async (_userId, _projectId, version) => {
      log.order.push('getByVersion');
      return version === 1 ? makePlan(1) : null;
    },
    getLatest: async () => {
      log.order.push('getLatest');
      return null;
    },
    getMaxVersion: async () => {
      log.order.push('getMaxVersion');
      return state.max;
    },
    insert: async (_userId, _projectId, row) => {
      log.order.push('insert');
      log.inserted.push(row);
      state.max = row.version;
      return makePlan(row.version);
    },
    ...overrides,
  };
}

function fakeCiora(complete: () => Promise<string>): CioraClient {
  return { complete };
}

function fakeLimiter(error?: unknown) {
  return async () => {
    if (error) throw error;
  };
}

async function caught(promise: Promise<unknown>): Promise<{
  code?: string;
  status?: number;
  message?: string;
  raw: unknown;
}> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; status?: number; message?: string };
    return { code: e.code, status: e.status, message: e.message, raw: error };
  }
  assert.fail('expected function to throw');
}

describe('plans service generate', () => {
  it('runs ownership, limiter, context, provider, parse, then insert on success', async () => {
    const log = newLog();
    const state: State = { max: 2 };
    const repo = fakeRepo(log, state);

    const result = await generatePlan(
      {
        repo,
        checkRateLimit: async () => {
          log.order.push('rateLimit');
        },
        ciora: fakeCiora(async () => {
          log.order.push('ciora');
          return VALID_OUTPUT;
        }),
      },
      USER_ID,
      PROJECT_ID,
      'Keep it simple.'
    );

    assert.deepEqual(log.order, [
      'projectExists',
      'rateLimit',
      'getProject',
      'listRecentMessages',
      'getLatest',
      'ciora',
      'getMaxVersion',
      'insert',
    ]);
    assert.equal(log.inserted.length, 1);
    assert.equal(log.inserted[0].version, 3);
    assert.deepEqual(log.inserted[0].content, CONTENT);
    assert.deepEqual(result.plan.content, CONTENT);
  });

  it('returns NOT_FOUND without calling the limiter or provider when not owned', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state, {
      projectExists: async () => {
        log.order.push('projectExists');
        return false;
      },
    });

    await assert.rejects(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => {
            log.order.push('ciora');
            return VALID_OUTPUT;
          }),
        },
        USER_ID,
        PROJECT_ID
      ),
      { code: 'NOT_FOUND', status: 404 }
    );

    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.inserted, []);
  });

  it('does not call the provider or persist when the limiter rejects', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    await assert.rejects(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(
            toApiError('RATE_LIMITED', { retryAfterSeconds: 900 })
          ),
          ciora: fakeCiora(async () => {
            log.order.push('ciora');
            return VALID_OUTPUT;
          }),
        },
        USER_ID,
        PROJECT_ID
      ),
      { code: 'RATE_LIMITED', status: 429 }
    );

    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.inserted, []);
  });

  it('maps a provider timeout to AI_TIMEOUT and persists nothing', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    await assert.rejects(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => {
            throw toApiError('AI_TIMEOUT');
          }),
        },
        USER_ID,
        PROJECT_ID
      ),
      { code: 'AI_TIMEOUT', status: 504 }
    );

    assert.deepEqual(log.inserted, []);
  });

  it('maps a provider error safely and persists nothing', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    const error = await caught(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => {
            throw { code: 'AI_PROVIDER_ERROR', status: 502, message: SENTINEL };
          }),
        },
        USER_ID,
        PROJECT_ID
      )
    );

    assert.equal(error.code, 'AI_PROVIDER_ERROR');
    assert.equal(error.status, 502);
    assert.ok(!String(error.message).includes(SENTINEL));
    assert.deepEqual(log.inserted, []);
  });

  it('returns AI_INVALID_OUTPUT for invalid JSON and persists nothing', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    await assert.rejects(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => 'not json'),
        },
        USER_ID,
        PROJECT_ID
      ),
      { code: 'AI_INVALID_OUTPUT', status: 502 }
    );

    assert.deepEqual(log.inserted, []);
  });

  it('returns AI_INVALID_OUTPUT for a schema mismatch and persists nothing', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    const error = await caught(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () =>
            JSON.stringify({ content: { title: SENTINEL }, assumptions: [] })
          ),
        },
        USER_ID,
        PROJECT_ID
      )
    );

    assert.equal(error.code, 'AI_INVALID_OUTPUT');
    assert.equal(error.status, 502);
    assert.ok(!String(error.message).includes(SENTINEL));
    assert.deepEqual(log.inserted, []);
  });

  it('retries once on a version collision using the recomputed max', async () => {
    const log = newLog();
    const state: State = { max: 2 };
    let attempts = 0;
    const repo = fakeRepo(log, state, {
      insert: async (_userId, _projectId, row) => {
        log.order.push('insert');
        log.inserted.push(row);
        attempts += 1;
        if (attempts === 1) {
          state.max = row.version;
          throw { code: '23505' };
        }
        state.max = row.version;
        return makePlan(row.version);
      },
    });

    const result = await generatePlan(
      {
        repo,
        checkRateLimit: fakeLimiter(),
        ciora: fakeCiora(async () => {
          log.order.push('ciora');
          return VALID_OUTPUT;
        }),
      },
      USER_ID,
      PROJECT_ID
    );

    assert.deepEqual(
      log.inserted.map((row) => row.version),
      [3, 4]
    );
    assert.equal(
      log.order.filter((entry) => entry === 'getMaxVersion').length,
      2
    );
    assert.equal(result.plan.version, 4);
  });

  it('returns CONFLICT after a second version collision with exactly two attempts', async () => {
    const log = newLog();
    const state: State = { max: 2 };
    const repo = fakeRepo(log, state, {
      insert: async (_userId, _projectId, row) => {
        log.order.push('insert');
        log.inserted.push(row);
        state.max = row.version;
        throw { code: '23505' };
      },
    });

    await assert.rejects(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => {
            log.order.push('ciora');
            return VALID_OUTPUT;
          }),
        },
        USER_ID,
        PROJECT_ID
      ),
      { code: 'CONFLICT', status: 409 }
    );

    assert.equal(log.inserted.length, 2);
    assert.equal(
      log.order.filter((entry) => entry === 'insert').length,
      2
    );
  });

  it('includes the latest plan content in the provider prompt when one exists', async () => {
    const log = newLog();
    const state: State = { max: 2 };
    let prompt = '';
    const repo = fakeRepo(log, state, {
      getLatest: async () => {
        log.order.push('getLatest');
        return {
          ...makePlan(2),
          content: { ...CONTENT, title: 'PREVIOUS_PLAN_SENTINEL' },
        };
      },
    });

    await generatePlan(
      {
        repo,
        checkRateLimit: fakeLimiter(),
        ciora: {
          complete: async (messages) => {
            prompt = messages.map((message) => message.content).join('\n');
            return VALID_OUTPUT;
          },
        },
      },
      USER_ID,
      PROJECT_ID
    );

    assert.ok(prompt.includes('Previous plan (most recent version):'));
    assert.ok(prompt.includes('PREVIOUS_PLAN_SENTINEL'));
  });

  it('omits the previous plan section when no plan exists', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    let prompt = '';
    const repo = fakeRepo(log, state);

    await generatePlan(
      {
        repo,
        checkRateLimit: fakeLimiter(),
        ciora: {
          complete: async (messages) => {
            prompt = messages.map((message) => message.content).join('\n');
            return VALID_OUTPUT;
          },
        },
      },
      USER_ID,
      PROJECT_ID
    );

    assert.ok(!prompt.includes('Previous plan'));
  });

  it('does not mention user guidance when instructions are absent', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    let prompt = '';
    const repo = fakeRepo(log, state);

    await generatePlan(
      {
        repo,
        checkRateLimit: fakeLimiter(),
        ciora: {
          complete: async (messages) => {
            prompt = messages.map((message) => message.content).join('\n');
            return VALID_OUTPUT;
          },
        },
      },
      USER_ID,
      PROJECT_ID
    );

    assert.ok(!prompt.includes('User guidance'));
  });

  it('appends present instructions as labeled user guidance', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    let prompt = '';
    const repo = fakeRepo(log, state);

    await generatePlan(
      {
        repo,
        checkRateLimit: fakeLimiter(),
        ciora: {
          complete: async (messages) => {
            prompt = messages.map((message) => message.content).join('\n');
            return VALID_OUTPUT;
          },
        },
      },
      USER_ID,
      PROJECT_ID,
      'Focus on mobile.'
    );

    assert.ok(prompt.includes('User guidance: Focus on mobile.'));
  });

  it('maps other insert errors without leaking database text', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state, {
      insert: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
    });

    const error = await caught(
      generatePlan(
        {
          repo,
          checkRateLimit: fakeLimiter(),
          ciora: fakeCiora(async () => VALID_OUTPUT),
        },
        USER_ID,
        PROJECT_ID
      )
    );

    assert.equal(error.code, 'INTERNAL_ERROR');
    assert.equal(error.status, 500);
    assert.ok(!String(error.message).includes(SENTINEL));
  });
});

describe('plans service reads', () => {
  it('lists plan summaries without content', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    const result = await listPlans(repo, USER_ID, PROJECT_ID);

    assert.deepEqual(log.order, ['projectExists', 'list']);
    assert.equal(result.plans.length, 2);
    for (const plan of result.plans) {
      assert.ok(!('content' in plan));
    }
  });

  it('rejects invalid version segments with VALIDATION_ERROR', async () => {
    for (const version of ['0', '-1', '1.5', 'abc', '']) {
      const log = newLog();
      const state: State = { max: 0 };
      const repo = fakeRepo(log, state);

      await assert.rejects(
        getPlanVersion(repo, USER_ID, PROJECT_ID, version),
        { code: 'VALIDATION_ERROR', status: 400 }
      );
      assert.deepEqual(log.order, []);
    }
  });

  it('returns NOT_FOUND for an unknown version', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    await assert.rejects(
      getPlanVersion(repo, USER_ID, PROJECT_ID, '2'),
      { code: 'NOT_FOUND', status: 404 }
    );

    assert.deepEqual(log.order, [
      'projectExists',
      'getByVersion',
    ]);
  });

  it('returns one plan version with content', async () => {
    const log = newLog();
    const state: State = { max: 0 };
    const repo = fakeRepo(log, state);

    const result = await getPlanVersion(repo, USER_ID, PROJECT_ID, '1');

    assert.equal(result.plan.version, 1);
    assert.deepEqual(result.plan.content, CONTENT);
  });
});
