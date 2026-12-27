import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getWorkflow,
  saveWorkflow,
  workflowFromPlan,
} from '../src/lib/server/workflow.ts';
import type { WorkflowRepo } from '../src/lib/server/workflow-repo.ts';
import type {
  Plan,
  PlanContent,
  WorkflowEdge,
  WorkflowEdgeInput,
  WorkflowNode,
  WorkflowNodeInput,
} from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_database_raw_detail';

const CONTENT: PlanContent = {
  title: 'To-do app',
  summary: 'A small app.',
  goals: [],
  non_goals: [],
  target_users: [],
  features: [],
  phases: [
    {
      key: 'discovery',
      name: 'Discovery',
      description: 'Understand.',
      tasks: [
        {
          key: 'interviews',
          title: 'Interviews',
          description: 'Talk to users.',
          type: 'task',
        },
      ],
    },
  ],
  open_questions: [],
};

function makeNode(index: number): WorkflowNodeInput {
  return {
    node_key: `node-${index}`,
    node_type: 'task',
    title: `Node ${index}`,
    description: null,
    phase: null,
    position: { x: index, y: 0 },
    data: {},
  };
}

function nodeRow(node: WorkflowNodeInput): WorkflowNode {
  return {
    id: `id-${node.node_key}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    node_key: node.node_key,
    node_type: node.node_type,
    title: node.title,
    description: node.description ?? null,
    phase: node.phase ?? null,
    position: node.position,
    data: node.data ?? {},
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  };
}

function edgeRow(edge: WorkflowEdgeInput): WorkflowEdge {
  return {
    id: `id-${edge.edge_key}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    edge_key: edge.edge_key,
    source_node_key: edge.source_node_key,
    target_node_key: edge.target_node_key,
    data: edge.data ?? {},
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function makePlan(version: number, content: PlanContent = CONTENT): Plan {
  return {
    id: `plan-${version}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    version,
    content,
    assumptions: [],
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

interface Log {
  order: string[];
  saved: Array<{
    nodes: WorkflowNodeInput[];
    edges: WorkflowEdgeInput[];
  }>;
}

function fakeRepo(overrides: Partial<WorkflowRepo> = {}): {
  repo: WorkflowRepo;
  log: Log;
} {
  const log: Log = { order: [], saved: [] };
  const repo: WorkflowRepo = {
    projectExists: async () => {
      log.order.push('projectExists');
      return true;
    },
    getPlanByVersion: async (_userId, _projectId, version) => {
      log.order.push('getPlanByVersion');
      return version === 1 ? makePlan(1) : null;
    },
    readGraph: async () => {
      log.order.push('readGraph');
      return { nodes: [], edges: [], viewport: null };
    },
    patchNodeData: async () => null,
    saveWorkflow: async (_userId, _projectId, nodes, edges) => {
      log.order.push('saveWorkflow');
      log.saved.push({ nodes, edges });
    },
    ...overrides,
  };
  return { repo, log };
}

async function caught(promise: Promise<unknown>): Promise<{
  code?: string;
  status?: number;
  message?: string;
}> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; status?: number; message?: string };
    return { code: e.code, status: e.status, message: e.message };
  }
  assert.fail('expected function to throw');
}

describe('workflow service save', () => {
  it('returns NOT_FOUND and does not call the RPC when the project is not owned', async () => {
    const { repo, log } = fakeRepo({
      projectExists: async () => {
        log.order.push('projectExists');
        return false;
      },
    });

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, [makeNode(0)], []),
      { code: 'NOT_FOUND', status: 404 }
    );
    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.saved, []);
  });

  it('rejects an edge whose endpoint is absent from the payload before the RPC', async () => {
    const { repo, log } = fakeRepo();
    const nodes = [makeNode(0)];
    const edges: WorkflowEdgeInput[] = [
      {
        edge_key: 'edge-1',
        source_node_key: 'node-0',
        target_node_key: 'missing',
        data: {},
      },
    ];

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, nodes, edges),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.saved, []);
  });

  it('rejects 501 nodes with VALIDATION_ERROR before the RPC', async () => {
    const { repo, log } = fakeRepo();
    const nodes = Array.from({ length: 501 }, (_, i) => makeNode(i));

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, nodes, []),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
    assert.deepEqual(log.order, ['projectExists']);
    assert.deepEqual(log.saved, []);
  });

  it('rejects a self-loop edge with VALIDATION_ERROR before the RPC', async () => {
    const { repo, log } = fakeRepo();
    const nodes = [makeNode(0)];
    const edges: WorkflowEdgeInput[] = [
      {
        edge_key: 'edge-1',
        source_node_key: 'node-0',
        target_node_key: 'node-0',
        data: {},
      },
    ];

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, nodes, edges),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
    assert.deepEqual(log.saved, []);
  });

  it('maps P0002 from the RPC to NOT_FOUND', async () => {
    const { repo, log } = fakeRepo({
      saveWorkflow: async () => {
        log.order.push('saveWorkflow');
        throw { code: 'P0002' };
      },
    });

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, [makeNode(0)], []),
      { code: 'NOT_FOUND', status: 404 }
    );
  });

  it('maps 23505 from the RPC to CONFLICT', async () => {
    const { repo, log } = fakeRepo({
      saveWorkflow: async () => {
        log.order.push('saveWorkflow');
        throw { code: '23505' };
      },
    });

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, [makeNode(0)], []),
      { code: 'CONFLICT', status: 409 }
    );
  });

  it('maps 23503 from the RPC to VALIDATION_ERROR', async () => {
    const { repo, log } = fakeRepo({
      saveWorkflow: async () => {
        log.order.push('saveWorkflow');
        throw { code: '23503' };
      },
    });

    await assert.rejects(
      saveWorkflow(repo, USER_ID, PROJECT_ID, [makeNode(0)], []),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
  });

  it('never leaks raw database error text', async () => {
    const { repo } = fakeRepo({
      saveWorkflow: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
    });

    const error = await caught(
      saveWorkflow(repo, USER_ID, PROJECT_ID, [makeNode(0)], [])
    );
    assert.equal(error.code, 'INTERNAL_ERROR');
    assert.equal(error.status, 500);
    assert.ok(!String(error.message).includes(SENTINEL));
  });

  it('calls the RPC once with arrays, then re-reads exactly once', async () => {
    const { repo, log } = fakeRepo();
    const nodes = [makeNode(0), makeNode(1)];
    const edges: WorkflowEdgeInput[] = [
      {
        edge_key: 'edge-1',
        source_node_key: 'node-0',
        target_node_key: 'node-1',
        data: {},
      },
    ];

    await saveWorkflow(repo, USER_ID, PROJECT_ID, nodes, edges);

    assert.deepEqual(log.order, [
      'projectExists',
      'saveWorkflow',
      'readGraph',
    ]);
    assert.equal(log.saved.length, 1);
    assert.ok(Array.isArray(log.saved[0].nodes));
    assert.ok(Array.isArray(log.saved[0].edges));
    assert.equal(log.saved[0].nodes.length, 2);
    assert.equal(log.saved[0].edges.length, 1);
  });
});

describe('workflow service reads', () => {
  it('returns NOT_FOUND without reading the graph when not owned', async () => {
    const { repo, log } = fakeRepo({
      projectExists: async () => {
        log.order.push('projectExists');
        return false;
      },
    });

    await assert.rejects(getWorkflow(repo, USER_ID, PROJECT_ID), {
      code: 'NOT_FOUND',
      status: 404,
    });
    assert.deepEqual(log.order, ['projectExists']);
  });

  it('returns the graph with a null viewport when unset', async () => {
    const { repo } = fakeRepo();
    const result = await getWorkflow(repo, USER_ID, PROJECT_ID);
    assert.deepEqual(result, { nodes: [], edges: [], viewport: null });
  });
});

describe('workflow service from-plan', () => {
  it('returns NOT_FOUND when the plan version is missing', async () => {
    const { repo, log } = fakeRepo();

    await assert.rejects(
      workflowFromPlan(repo, USER_ID, PROJECT_ID, 2),
      { code: 'NOT_FOUND', status: 404 }
    );
    assert.deepEqual(log.order, ['projectExists', 'getPlanByVersion']);
    assert.deepEqual(log.saved, []);
  });

  it('returns NOT_FOUND without loading a plan when not owned', async () => {
    const { repo, log } = fakeRepo({
      projectExists: async () => {
        log.order.push('projectExists');
        return false;
      },
    });

    await assert.rejects(
      workflowFromPlan(repo, USER_ID, PROJECT_ID, 1),
      { code: 'NOT_FOUND', status: 404 }
    );
    assert.deepEqual(log.order, ['projectExists']);
  });

  it('rejects invalid stored plan content with VALIDATION_ERROR', async () => {
    const { repo, log } = fakeRepo({
      getPlanByVersion: async () => {
        log.order.push('getPlanByVersion');
        return makePlan(1, { ...CONTENT, phases: 'nope' } as unknown as PlanContent);
      },
    });

    await assert.rejects(
      workflowFromPlan(repo, USER_ID, PROJECT_ID, 1),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
    assert.deepEqual(log.saved, []);
  });

  it('passes the generated payload through the same RPC path as PUT', async () => {
    const { repo, log } = fakeRepo();

    const result = await workflowFromPlan(repo, USER_ID, PROJECT_ID, 1);

    assert.deepEqual(log.order, [
      'projectExists',
      'getPlanByVersion',
      'readGraph',
      'saveWorkflow',
      'readGraph',
    ]);
    assert.equal(log.saved.length, 1);
    assert.deepEqual(
      log.saved[0].nodes.map((node) => node.node_key),
      ['phase-discovery', 'task-discovery-interviews']
    );
    assert.deepEqual(
      log.saved[0].edges.map((edge) => edge.edge_key),
      ['edge-discovery-interviews']
    );
    assert.equal(result.viewport, null);
  });

  it('re-reads persisted rows after the RPC', async () => {
    const node = nodeRow(makeNode(0));
    const edge = edgeRow({
      edge_key: 'edge-1',
      source_node_key: 'node-0',
      target_node_key: 'node-0',
      data: {},
    });
    const { repo } = fakeRepo({
      readGraph: async () => ({
        nodes: [node],
        edges: [edge],
        viewport: { x: 1, y: 2, zoom: 1 },
      }),
    });

    const result = await workflowFromPlan(repo, USER_ID, PROJECT_ID, 1);
    assert.deepEqual(result, {
      nodes: [node],
      edges: [edge],
      viewport: { x: 1, y: 2, zoom: 1 },
    });
  });
});
