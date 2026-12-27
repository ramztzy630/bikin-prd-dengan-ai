import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMessagePrompt } from '../src/lib/server/ai/prompts/messages.ts';
import { createTaskStatusHandlers, workflowFromPlan } from '../src/lib/server/workflow.ts';
import type { WorkflowRepo } from '../src/lib/server/workflow-repo.ts';
import { taskNodes, taskStatus } from '../src/lib/tasks.ts';
import type { PlanContent, WorkflowNode, WorkflowNodeInput } from '../src/lib/types/api.ts';
import { trackWorkflowWrite, workflowWritesSettled } from '../src/lib/workflowWrites.ts';

const USER = '11111111-1111-4111-8111-111111111111';
const PROJECT = '33333333-3333-4333-8333-333333333333';
const PLAN = {
  title: 'Kasir', summary: '', goals: [], non_goals: [], target_users: [], features: [],
  phases: [{
    key: 'a', name: 'Fase A', description: '',
    tasks: ['satu', 'dua'].map((key) => ({ key, title: `Task ${key}`, description: '', type: 'task' as const })),
  }],
  open_questions: [],
} satisfies PlanContent;

const row = (node: Partial<WorkflowNode>) => ({ node_type: 'task', data: {}, ...node }) as WorkflowNode;

function repoWith(nodes: WorkflowNode[], owner = USER) {
  const saved: WorkflowNodeInput[][] = [];
  const repo: WorkflowRepo = {
    projectExists: async (userId) => userId === owner,
    getPlanByVersion: async () => ({ content: PLAN }) as never,
    readGraph: async () => ({ nodes, edges: [], viewport: null }),
    patchNodeData: async (_user, _project, key, patch) => {
      const node = nodes.find((n) => n.node_key === key);
      return node ? { ...node, data: { ...node.data, ...patch } } : null;
    },
    saveWorkflow: async (_user, _project, next) => void saved.push(next),
  };
  return { repo, saved };
}

function patch(repo: WorkflowRepo, body: unknown, nodeKey = 'n1', userId = USER) {
  const { PATCH } = createTaskStatusHandlers({ resolve: async () => ({ userId, repo }) });
  return PATCH(
    new Request('http://x', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ projectId: PROJECT, nodeKey }) }
  );
}

describe('task status', () => {
  it('treats missing or unknown values as not started', () => {
    assert.equal(taskStatus(undefined), 'todo');
    assert.equal(taskStatus({ status: 'x' }), 'todo');
    assert.equal(taskStatus({ status: 'done' }), 'done');
    assert.equal(taskNodes([row({}), row({ node_type: 'milestone' })]).length, 1);
  });

  it('updates one node and keeps its other data', async () => {
    const { repo } = repoWith([row({ node_key: 'n1', data: { color: 'red' } })]);
    const response = await patch(repo, { status: 'doing' });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).node.data, { color: 'red', status: 'doing' });
  });

  it('rejects bad input, missing nodes, and other users', async () => {
    const { repo } = repoWith([row({ node_key: 'n1' })]);
    assert.equal((await patch(repo, { status: 'selesai' })).status, 422);
    assert.equal((await patch(repo, { status: 'done', title: 'x' })).status, 422);
    assert.equal((await patch(repo, { status: 'done' }, 'hilang')).status, 404);
    assert.equal((await patch(repo, { status: 'done' }, '../x')).status, 404);
    assert.equal((await patch(repo, { status: 'done' }, 'n1', PROJECT)).status, 404);
  });

  it('keeps progress when the workflow is rebuilt, unless the task changed', async () => {
    const { repo, saved } = repoWith([
      row({ node_key: 'task-a-satu', title: 'Task satu', data: { status: 'done' } }),
      row({ node_key: 'task-a-dua', title: 'Judul lama', data: { status: 'done' } }),
    ]);
    await workflowFromPlan(repo, USER, PROJECT, 1);
    assert.deepEqual(saved[0].map((n) => taskStatus(n.data)), ['todo', 'done', 'todo']);
  });
});

it('views wait for running workflow writes, even failed ones', async () => {
  let finish = () => {};
  const order: string[] = [];
  void trackWorkflowWrite('p', new Promise<void>((resolve) => (finish = resolve)));
  trackWorkflowWrite('p', Promise.reject(new Error('x'))).catch(() => {});
  const waiting = workflowWritesSettled('p').then(() => order.push('load'));
  await Promise.resolve();
  order.push('saved');
  finish();
  await waiting;
  assert.deepEqual(order, ['saved', 'load']);
});

it('the chat knows the idea and the chosen template', () => {
  const [system] = buildMessagePrompt([], 'Halo', {
    name: 'Kasir', idea: 'Kasir warung', description: 'Template: SaaS. Next.js',
  });
  assert.match(system.content, /Kasir warung/);
  assert.match(system.content, /Template: SaaS\. Next\.js/);
});
