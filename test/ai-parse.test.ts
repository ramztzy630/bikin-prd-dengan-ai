import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseAiJson } from '../src/lib/server/ai/parse.ts';
import {
  DocumentsOutputSchema,
  PlanOutputSchema,
} from '../src/lib/server/ai/output-schemas.ts';

const SENTINEL = 'OUTPUT_SENTINEL';

const validPlan = {
  content: {
    title: 'App',
    summary: 'A plan',
    goals: ['ship'],
    non_goals: [],
    target_users: ['devs'],
    features: [
      {
        key: 'feature-1',
        title: 'Feature',
        description: 'Does a thing',
        priority: 'must',
      },
    ],
    phases: [
      {
        key: 'phase-1',
        name: 'Phase',
        description: 'First',
        tasks: [
          {
            key: 'task-1',
            title: 'Task',
            description: 'Do it',
            type: 'task',
          },
        ],
      },
    ],
    open_questions: [],
  },
  assumptions: ['assumption'],
};

async function caught(fn: () => unknown): Promise<{
  code?: string;
  status?: number;
  message?: string;
  raw: unknown;
}> {
  try {
    fn();
  } catch (err) {
    const e = err as { code?: string; status?: number; message?: string };
    return { code: e.code, status: e.status, message: e.message, raw: err };
  }
  assert.fail('expected function to throw');
}

describe('parseAiJson', () => {
  it('accepts valid plan output', () => {
    const parsed = parseAiJson(JSON.stringify(validPlan), PlanOutputSchema);
    assert.deepEqual(parsed, validPlan);
  });

  it('accepts valid documents output', () => {
    const output = {
      documents: [{ file_name: 'PRD.md', content: '# PRD' }],
    };
    const parsed = parseAiJson(
      JSON.stringify(output),
      DocumentsOutputSchema
    );
    assert.deepEqual(parsed, output);
  });

  it('maps invalid JSON to AI_INVALID_OUTPUT without leaking content', async () => {
    const err = await caught(() =>
      parseAiJson(`{"title":"${SENTINEL}",`, PlanOutputSchema)
    );
    assert.equal(err.code, 'AI_INVALID_OUTPUT');
    assert.equal(err.status, 502);
    assert.ok(!(err.message ?? '').includes(SENTINEL));
    assert.ok(!JSON.stringify(err.raw).includes(SENTINEL));
  });

  it('maps a schema mismatch to AI_INVALID_OUTPUT without leaking values', async () => {
    const invalid = { content: { title: SENTINEL }, assumptions: [] };
    const err = await caught(() =>
      parseAiJson(JSON.stringify(invalid), PlanOutputSchema)
    );
    assert.equal(err.code, 'AI_INVALID_OUTPUT');
    assert.ok(!JSON.stringify(err.raw).includes(SENTINEL));
  });
});
