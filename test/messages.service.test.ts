import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sendMessage } from '../src/lib/server/messages.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import type {
  MessagesRepo,
  MessageInsertRow,
} from '../src/lib/server/messages-repo.ts';
import type { CioraClient } from '../src/lib/server/ciora.ts';
import type { MessageRole, ProjectMessage } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_provider_raw_detail';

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

interface CallLog {
  order: string[];
  inserted: MessageInsertRow[][];
}

function fakeRepo(
  log: CallLog,
  overrides: Partial<MessagesRepo> = {}
): MessagesRepo {
  return {
    getProject: async () => ({ name: 'Kasir', idea: 'Kasir warung', description: 'Template: SaaS.' }),
    projectExists: async () => {
      log.order.push('projectExists');
      return true;
    },
    list: async () => [],
    listRecent: async () => {
      log.order.push('listRecent');
      return [message('user', 'previous', 'a'), message('assistant', 'ok', 'b')];
    },
    insert: async (_userId, _projectId, rows) => {
      log.order.push('insert');
      log.inserted.push(rows);
      return {
        userMessage: message('user', rows[0].content, 'u'),
        assistantMessage: message('assistant', rows[1].content, 'a'),
      };
    },
    ...overrides,
  };
}

function fakeCiora(
  log: CallLog,
  complete: () => Promise<string>
): CioraClient {
  return {
    complete: async () => {
      log.order.push('ciora');
      return complete();
    },
  };
}

function fakeLimiter(log: CallLog, error?: unknown) {
  return async () => {
    log.order.push('rateLimit');
    if (error) throw error;
  };
}

function newLog(): CallLog {
  return { order: [], inserted: [] };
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

describe('messages service', () => {
  it('checks the rate limit before the provider and inserts nothing when limited', async () => {
    const log = newLog();
    let cioraCalls = 0;
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => {
      cioraCalls += 1;
      return 'reply';
    });
    const rateError = toApiError('RATE_LIMITED', { retryAfterSeconds: 600 });

    await assert.rejects(
      sendMessage(
        {
          repo,
          checkRateLimit: fakeLimiter(log, rateError),
          ciora,
        },
        USER_ID,
        PROJECT_ID,
        'hello'
      ),
      { code: 'RATE_LIMITED', status: 429 }
    );

    assert.equal(cioraCalls, 0);
    assert.deepEqual(log.order, ['projectExists', 'rateLimit']);
    assert.deepEqual(log.inserted, []);
  });

  it('returns NOT_FOUND without consuming quota when the project is not owned', async () => {
    const log = newLog();
    const repo = fakeRepo(log, {
      projectExists: async () => {
        log.order.push('projectExists');
        return false;
      },
    });
    const ciora = fakeCiora(log, async () => 'reply');

    await assert.rejects(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        'hello'
      ),
      { code: 'NOT_FOUND', status: 404 }
    );

    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.inserted, []);
  });

  it('returns AI_TIMEOUT and inserts nothing on a provider timeout', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => {
      throw toApiError('AI_TIMEOUT');
    });

    await assert.rejects(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        'hello'
      ),
      { code: 'AI_TIMEOUT', status: 504 }
    );

    assert.deepEqual(log.order, [
      'projectExists',
      'rateLimit',
      'listRecent',
      'ciora',
    ]);
    assert.deepEqual(log.inserted, []);
  });

  it('returns safe AI_PROVIDER_ERROR text and inserts nothing on a provider error', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => {
      throw { code: 'AI_PROVIDER_ERROR', status: 502, message: SENTINEL };
    });

    const error = await caught(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        'hello'
      )
    );

    assert.equal(error.code, 'AI_PROVIDER_ERROR');
    assert.equal(error.status, 502);
    assert.ok(!String(error.message).includes(SENTINEL));
    assert.deepEqual(log.inserted, []);
  });

  it('returns AI_INVALID_OUTPUT and inserts nothing when the reply is empty', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => '   \n  ');

    await assert.rejects(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        'hello'
      ),
      { code: 'AI_INVALID_OUTPUT', status: 502 }
    );

    assert.deepEqual(log.inserted, []);
  });

  it('persists the user and assistant rows in one insert on success', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => 'Here is a plan.');

    const result = await sendMessage(
      { repo, checkRateLimit: fakeLimiter(log), ciora },
      USER_ID,
      PROJECT_ID,
      '  Build a to-do app  '
    );

    assert.equal(log.inserted.length, 1);
    assert.deepEqual(log.inserted[0], [
      { role: 'user', content: 'Build a to-do app' },
      { role: 'assistant', content: 'Here is a plan.' },
    ]);
    assert.deepEqual(log.order, [
      'projectExists',
      'rateLimit',
      'listRecent',
      'ciora',
      'insert',
    ]);
    assert.equal(result.userMessage.role, 'user');
    assert.equal(result.assistantMessage.role, 'assistant');
  });

  it('rejects content over 8000 characters after trim before doing anything', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => 'reply');

    await assert.rejects(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        'x'.repeat(8_001)
      ),
      { code: 'VALIDATION_ERROR', status: 422 }
    );

    assert.deepEqual(log.order, []);
    assert.deepEqual(log.inserted, []);
  });

  it('rejects whitespace-only content before doing anything', async () => {
    const log = newLog();
    const repo = fakeRepo(log);
    const ciora = fakeCiora(log, async () => 'reply');

    await assert.rejects(
      sendMessage(
        { repo, checkRateLimit: fakeLimiter(log), ciora },
        USER_ID,
        PROJECT_ID,
        '     '
      ),
      { code: 'VALIDATION_ERROR', status: 422 }
    );

    assert.deepEqual(log.order, []);
    assert.deepEqual(log.inserted, []);
  });
});
