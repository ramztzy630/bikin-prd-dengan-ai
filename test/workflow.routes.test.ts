import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_JSON_BYTES } from '../src/lib/server/http.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import {
  createWorkflowFromPlanHandlers,
  createWorkflowHandlers,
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
const SENTINEL = 'SENTINEL_raw_internal_detail';
const BASE = `http://localhost/api/projects/${PROJECT_ID}/workflow`;
const FROM_PLAN = `${BASE}/from-plan`;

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

function makePlan(version: number): Plan {
  return {
    id: `plan-${version}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    version,
    content: CONTENT,
    assumptions: [],
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function fakeRepo(overrides: Partial<WorkflowRepo> = {}): WorkflowRepo {
  return {
    projectExists: async () => true,
    getPlanByVersion: async () => makePlan(1),
    readGraph: async () => ({
      nodes: [nodeRow(makeNode(0))],
      edges: [],
      viewport: null,
    }),
    patchNodeData: async () => null,
    saveWorkflow: async () => {},
    ...overrides,
  };
}

function withAuth(repo: WorkflowRepo = fakeRepo()) {
  return {
    resolve: async () => ({ userId: USER_ID, repo }),
  };
}

function withNoAuth() {
  return {
    resolve: async (): Promise<{ userId: string; repo: WorkflowRepo }> => {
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

function jsonRequest(body: unknown, method = 'PUT'): Request {
  return new Request(BASE, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('workflow routes', () => {
  it('returns 401 with an envelope and requestId when there is no session', async () => {
    const { GET } = createWorkflowHandlers(withNoAuth());
    const response = await GET(new Request(BASE), context);
    const { text, json } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
    assert.ok(!('retryAfterSeconds' in (json.error as object)));
  });

  it('rejects a text/plain body with 415', async () => {
    const { PUT } = createWorkflowHandlers(withAuth());
    const response = await PUT(
      new Request(BASE, {
        method: 'PUT',
        headers: { 'content-type': 'text/plain' },
        body: '{}',
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNSUPPORTED_MEDIA_TYPE', 415);
  });

  it('rejects a body over 256 KiB with 413', async () => {
    const { PUT } = createWorkflowHandlers(withAuth());
    const response = await PUT(
      jsonRequest({ nodes: [], edges: [], pad: 'x'.repeat(MAX_JSON_BYTES) }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'PAYLOAD_TOO_LARGE', 413);
  });

  it('rejects malformed JSON with 422', async () => {
    const { PUT } = createWorkflowHandlers(withAuth());
    const response = await PUT(
      new Request(BASE, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{"nodes":',
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('rejects an edge endpoint missing from the payload with 422', async () => {
    let saved = false;
    const { PUT } = createWorkflowHandlers(
      withAuth(
        fakeRepo({
          saveWorkflow: async () => {
            saved = true;
          },
        })
      )
    );
    const response = await PUT(
      jsonRequest({
        nodes: [makeNode(0)],
        edges: [
          {
            edge_key: 'edge-1',
            source_node_key: 'node-0',
            target_node_key: 'missing',
          },
        ],
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
    assert.equal(saved, false);
  });

  it('returns the graph with the contract shape on success', async () => {
    const node = nodeRow(makeNode(0));
    const { PUT } = createWorkflowHandlers(
      withAuth(fakeRepo({ readGraph: async () => ({ nodes: [node], edges: [], viewport: null }) }))
    );
    const response = await PUT(
      jsonRequest({ nodes: [makeNode(0)], edges: [] }),
      context
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 200);

    const body = JSON.parse(text) as {
      nodes: Array<Record<string, unknown>>;
      edges: unknown[];
      viewport: unknown;
    };
    assert.deepEqual(Object.keys(body), ['nodes', 'edges', 'viewport']);
    assert.equal(body.edges.length, 0);
    assert.equal(body.viewport, null);
    assert.deepEqual(Object.keys(body.nodes[0]).sort(), [
      'created_at',
      'data',
      'description',
      'id',
      'node_key',
      'node_type',
      'phase',
      'position',
      'project_id',
      'title',
      'updated_at',
      'user_id',
    ]);
  });

  it('returns a safe 500 without a sentinel or retryAfterSeconds', async () => {
    const { PUT } = createWorkflowHandlers(
      withAuth(
        fakeRepo({
          saveWorkflow: async () => {
            throw { code: 'XX000', message: SENTINEL };
          },
        })
      )
    );
    const response = await PUT(
      jsonRequest({ nodes: [makeNode(0)], edges: [] }),
      context
    );
    const { text, json } = await envelope(response);
    assertSafeError(response, text, 'INTERNAL_ERROR', 500);
    assert.ok(!('retryAfterSeconds' in (json.error as object)));
  });

  it('returns 401 for from-plan without a session', async () => {
    const { POST } = createWorkflowFromPlanHandlers(withNoAuth());
    const response = await POST(
      new Request(FROM_PLAN, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version: 1 }),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
  });

  it('returns 422 when the from-plan body is missing a version', async () => {
    const { POST } = createWorkflowFromPlanHandlers(withAuth());
    const response = await POST(
      new Request(FROM_PLAN, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('returns the graph with the contract shape on from-plan success', async () => {
    const { POST } = createWorkflowFromPlanHandlers(withAuth());
    const response = await POST(
      new Request(FROM_PLAN, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version: 1 }),
      }),
      context
    );
    const { text } = await envelope(response);
    assert.equal(response.status, 200);
    const body = JSON.parse(text) as Record<string, unknown>;
    assert.deepEqual(Object.keys(body), ['nodes', 'edges', 'viewport']);
  });
});

describe('workflow route modules', () => {
  function exportsOf(relative: string): string[] {
    const source = readFileSync(new URL(relative, import.meta.url), 'utf8');
    return [
      ...source.matchAll(/^export (async )?(function|const) (\w+)/gm),
    ].map((match) => match[3]);
  }

  it('exports only GET and PUT in the workflow route', () => {
    assert.deepEqual(
      exportsOf(
        '../src/app/api/projects/[projectId]/workflow/route.ts'
      ).sort(),
      ['GET', 'PUT']
    );
  });

  it('exports only POST in the from-plan route', () => {
    assert.deepEqual(
      exportsOf(
        '../src/app/api/projects/[projectId]/workflow/from-plan/route.ts'
      ).sort(),
      ['POST']
    );
  });
});
