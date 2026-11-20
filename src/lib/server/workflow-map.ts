import { toApiError } from './errors.ts';
import { NODE_KEY_PATTERN } from './schemas.ts';
import type {
  PlanContent,
  WorkflowEdgeInput,
  WorkflowNodeInput,
} from '../types/api.ts';

const KEY_MAX = 64;
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 2_000;
const MAX_NODES = 500;
const MAX_EDGES = 1_500;

export interface WorkflowGraphInput {
  nodes: WorkflowNodeInput[];
  edges: WorkflowEdgeInput[];
}

function sanitizeKey(raw: string): string {
  const replaced = raw.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, KEY_MAX);
  if (NODE_KEY_PATTERN.test(replaced)) return replaced;
  const prefixed = `n-${replaced}`.slice(0, KEY_MAX);
  return NODE_KEY_PATTERN.test(prefixed) ? prefixed : 'node';
}

function uniqueKey(raw: string, used: Set<string>): string {
  const base = sanitizeKey(raw);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate =
      sanitizeKey(raw).slice(0, KEY_MAX - suffix.length) + suffix;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
}

function title(text: string, fallback: string): string {
  return (text.slice(0, TITLE_MAX) || fallback.slice(0, TITLE_MAX)).slice(
    0,
    TITLE_MAX
  );
}

export function buildWorkflowFromPlan(plan: PlanContent): WorkflowGraphInput {
  const taskCount = plan.phases.reduce(
    (total, phase) => total + phase.tasks.length,
    0
  );
  const nodeCount = plan.phases.length + taskCount;

  if (nodeCount > MAX_NODES || taskCount > MAX_EDGES) {
    throw toApiError('VALIDATION_ERROR');
  }

  const nodes: WorkflowNodeInput[] = [];
  const edges: WorkflowEdgeInput[] = [];
  const usedNodeKeys = new Set<string>();
  const usedEdgeKeys = new Set<string>();

  plan.phases.forEach((phase, i) => {
    const phaseKey = uniqueKey(`phase-${phase.key}`, usedNodeKeys);
    nodes.push({
      node_key: phaseKey,
      node_type: 'milestone',
      title: title(phase.name, phase.key),
      description: phase.description.slice(0, DESCRIPTION_MAX),
      phase: phase.key,
      position: { x: i * 360, y: 0 },
      data: {},
    });

    phase.tasks.forEach((task, j) => {
      const taskKey = uniqueKey(
        `task-${phase.key}-${task.key}`,
        usedNodeKeys
      );
      nodes.push({
        node_key: taskKey,
        node_type: task.type,
        title: title(task.title, task.key),
        description: task.description.slice(0, DESCRIPTION_MAX),
        phase: phase.key,
        position: { x: i * 360, y: 160 + j * 160 },
        data: {},
      });
      edges.push({
        edge_key: uniqueKey(
          `edge-${phase.key}-${task.key}`,
          usedEdgeKeys
        ),
        source_node_key: phaseKey,
        target_node_key: taskKey,
        data: {},
      });
    });
  });

  return { nodes, edges };
}
