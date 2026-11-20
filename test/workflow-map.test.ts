import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkflowFromPlan } from '../src/lib/server/workflow-map.ts';
import {
  NODE_KEY_PATTERN,
  SaveWorkflowRequestSchema,
  WorkflowEdgeInputSchema,
  WorkflowNodeInputSchema,
} from '../src/lib/server/schemas.ts';
import type { PlanContent } from '../src/lib/types/api.ts';

function plan(overrides: Partial<PlanContent> = {}): PlanContent {
  return {
    title: 'To-do app',
    summary: 'A small app.',
    goals: ['Track tasks'],
    non_goals: [],
    target_users: ['Students'],
    features: [],
    phases: [
      {
        key: 'discovery',
        name: 'Discovery',
        description: 'Understand the problem.',
        tasks: [
          {
            key: 'interviews',
            title: 'Run interviews',
            description: 'Talk to users.',
            type: 'task',
          },
          {
            key: 'brief',
            title: 'Write brief',
            description: 'Write it down.',
            type: 'document',
          },
        ],
      },
      {
        key: 'build',
        name: 'Build',
        description: 'Build the product.',
        tasks: [],
      },
    ],
    open_questions: [],
    ...overrides,
  };
}

function assertValidGraph(graph: ReturnType<typeof buildWorkflowFromPlan>) {
  for (const node of graph.nodes) {
    assert.equal(WorkflowNodeInputSchema.safeParse(node).success, true);
    assert.match(node.node_key, NODE_KEY_PATTERN);
  }
  for (const edge of graph.edges) {
    assert.equal(WorkflowEdgeInputSchema.safeParse(edge).success, true);
    assert.match(edge.edge_key, NODE_KEY_PATTERN);
  }
  assert.equal(
    SaveWorkflowRequestSchema.safeParse(graph).success,
    true
  );
}

describe('workflow map', () => {
  it('is deterministic for the same plan', () => {
    const input = plan();
    assert.deepEqual(
      buildWorkflowFromPlan(input),
      buildWorkflowFromPlan(input)
    );
  });

  it('produces unique keys that match the contract pattern', () => {
    const graph = buildWorkflowFromPlan(plan());
    assertValidGraph(graph);

    const nodeKeys = graph.nodes.map((node) => node.node_key);
    const edgeKeys = graph.edges.map((edge) => edge.edge_key);
    assert.equal(new Set(nodeKeys).size, nodeKeys.length);
    assert.equal(new Set(edgeKeys).size, edgeKeys.length);
  });

  it('appends a deterministic suffix when sanitized keys collide', () => {
    const first = 'p'.repeat(58) + '-one';
    const second = 'p'.repeat(58) + '-two';
    const graph = buildWorkflowFromPlan(
      plan({
        phases: [
          {
            key: first,
            name: 'First',
            description: '',
            tasks: [],
          },
          {
            key: second,
            name: 'Second',
            description: '',
            tasks: [],
          },
        ],
      })
    );

    assertValidGraph(graph);
    assert.equal(graph.nodes.length, 2);
    assert.notEqual(graph.nodes[0].node_key, graph.nodes[1].node_key);
    assert.ok(graph.nodes[1].node_key.endsWith('-2'));
    assert.ok(graph.nodes[1].node_key.length <= 64);
    assert.deepEqual(
      buildWorkflowFromPlan(
        plan({
          phases: [
            { key: first, name: 'First', description: '', tasks: [] },
            { key: second, name: 'Second', description: '', tasks: [] },
          ],
        })
      ),
      graph
    );
  });

  it('never creates self-loops', () => {
    const graph = buildWorkflowFromPlan(plan());
    for (const edge of graph.edges) {
      assert.notEqual(edge.source_node_key, edge.target_node_key);
    }
  });

  it('rejects a plan over the node limit with VALIDATION_ERROR', () => {
    const phases = Array.from({ length: 501 }, (_, i) => ({
      key: `phase${i}`,
      name: `Phase ${i}`,
      description: '',
      tasks: [],
    }));
    assert.throws(
      () => buildWorkflowFromPlan(plan({ phases })),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
  });

  it('rejects a plan over the edge limit with VALIDATION_ERROR', () => {
    const tasks = Array.from({ length: 1_501 }, (_, i) => ({
      key: `task${i}`,
      title: `Task ${i}`,
      description: '',
      type: 'task' as const,
    }));
    assert.throws(
      () =>
        buildWorkflowFromPlan(
          plan({
            phases: [
              { key: 'only', name: 'Only', description: '', tasks },
            ],
          })
        ),
      { code: 'VALIDATION_ERROR', status: 422 }
    );
  });

  it('computes positions deterministically from phase and task indexes', () => {
    const graph = buildWorkflowFromPlan(plan());
    const byKey = new Map(graph.nodes.map((node) => [node.node_key, node]));

    assert.deepEqual(byKey.get('phase-discovery')?.position, { x: 0, y: 0 });
    assert.deepEqual(byKey.get('phase-build')?.position, { x: 360, y: 0 });
    assert.deepEqual(byKey.get('task-discovery-interviews')?.position, {
      x: 0,
      y: 160,
    });
    assert.deepEqual(byKey.get('task-discovery-brief')?.position, {
      x: 0,
      y: 320,
    });
  });

  it('returns an empty graph for an empty plan', () => {
    assert.deepEqual(
      buildWorkflowFromPlan(plan({ phases: [] })),
      { nodes: [], edges: [] }
    );
  });

  it('connects each phase to its tasks with the contract edge shape', () => {
    const graph = buildWorkflowFromPlan(plan());
    assert.deepEqual(
      graph.edges.map((edge) => ({
        edge_key: edge.edge_key,
        source: edge.source_node_key,
        target: edge.target_node_key,
      })),
      [
        {
          edge_key: 'edge-discovery-interviews',
          source: 'phase-discovery',
          target: 'task-discovery-interviews',
        },
        {
          edge_key: 'edge-discovery-brief',
          source: 'phase-discovery',
          target: 'task-discovery-brief',
        },
      ]
    );
  });
});
