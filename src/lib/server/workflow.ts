import { z } from 'zod';
import { mapDbError, toApiError, type ApiError } from './errors.ts';
import {
  errorResponse,
  generateRequestId,
  readJsonBody,
  requireJsonContentType,
} from './http.ts';
import {
  NODE_KEY_PATTERN,
  SaveWorkflowRequestSchema,
  UpdateTaskStatusRequestSchema,
  WorkflowFromPlanRequestSchema,
  toZodFieldDetails,
} from './schemas.ts';
import {
  createSupabaseServerClient,
  requireUser as requireSessionUser,
} from './supabase.ts';
import { PlanContentSchema } from './ai/output-schemas.ts';
import { buildWorkflowFromPlan } from './workflow-map.ts';
import {
  createSupabaseWorkflowRepo,
  type WorkflowGraph,
  type WorkflowRepo,
} from './workflow-repo.ts';
import { taskStatus, type TaskStatus } from '../tasks.ts';
import type {
  WorkflowEdgeInput,
  WorkflowNode,
  WorkflowNodeInput,
} from '../types/api.ts';

export type WorkflowResponse = WorkflowGraph;

function asApiError(error: unknown): ApiError {
  const candidate = error as Partial<ApiError> | null;
  if (
    candidate &&
    typeof candidate.code === 'string' &&
    typeof candidate.status === 'number' &&
    typeof candidate.message === 'string'
  ) {
    return candidate as ApiError;
  }
  return toApiError('INTERNAL_ERROR');
}

async function assertOwned(
  repo: WorkflowRepo,
  userId: string,
  projectId: string
): Promise<void> {
  let owned: boolean;
  try {
    owned = await repo.projectExists(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!owned) throw toApiError('NOT_FOUND');
}

function validateGraph(
  nodes: WorkflowNodeInput[],
  edges: WorkflowEdgeInput[]
): { nodes: WorkflowNodeInput[]; edges: WorkflowEdgeInput[] } {
  const parsed = SaveWorkflowRequestSchema.safeParse({ nodes, edges });
  if (!parsed.success) {
    throw toApiError('VALIDATION_ERROR', {
      details: toZodFieldDetails(parsed.error.issues),
    });
  }

  const data = parsed.data;
  const nodeKeys = new Set<string>();
  data.nodes.forEach((node, index) => {
    if (nodeKeys.has(node.node_key)) {
      throw toApiError('VALIDATION_ERROR', {
        details: [
          {
            path: `nodes[${index}].node_key`,
            message: 'Node keys must be unique.',
          },
        ],
      });
    }
    nodeKeys.add(node.node_key);
  });

  const edgeKeys = new Set<string>();
  data.edges.forEach((edge, index) => {
    if (edgeKeys.has(edge.edge_key)) {
      throw toApiError('VALIDATION_ERROR', {
        details: [
          {
            path: `edges[${index}].edge_key`,
            message: 'Edge keys must be unique.',
          },
        ],
      });
    }
    edgeKeys.add(edge.edge_key);

    if (!nodeKeys.has(edge.source_node_key)) {
      throw toApiError('VALIDATION_ERROR', {
        details: [
          {
            path: `edges[${index}].source_node_key`,
            message: 'Source node is missing from the payload.',
          },
        ],
      });
    }
    if (!nodeKeys.has(edge.target_node_key)) {
      throw toApiError('VALIDATION_ERROR', {
        details: [
          {
            path: `edges[${index}].target_node_key`,
            message: 'Target node is missing from the payload.',
          },
        ],
      });
    }
  });

  return data;
}

async function applyGraph(
  repo: WorkflowRepo,
  userId: string,
  projectId: string,
  nodes: WorkflowNodeInput[],
  edges: WorkflowEdgeInput[]
): Promise<WorkflowResponse> {
  const graph = validateGraph(nodes, edges);

  try {
    await repo.saveWorkflow(userId, projectId, graph.nodes, graph.edges);
  } catch (error) {
    throw mapDbError(error, 'write');
  }

  try {
    return await repo.readGraph(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

export async function getWorkflow(
  repo: WorkflowRepo,
  userId: string,
  projectId: string
): Promise<WorkflowResponse> {
  await assertOwned(repo, userId, projectId);
  try {
    return await repo.readGraph(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

export async function saveWorkflow(
  repo: WorkflowRepo,
  userId: string,
  projectId: string,
  nodes: WorkflowNodeInput[],
  edges: WorkflowEdgeInput[]
): Promise<WorkflowResponse> {
  await assertOwned(repo, userId, projectId);
  return applyGraph(repo, userId, projectId, nodes, edges);
}

export async function workflowFromPlan(
  repo: WorkflowRepo,
  userId: string,
  projectId: string,
  version: number
): Promise<WorkflowResponse> {
  await assertOwned(repo, userId, projectId);

  let plan;
  try {
    plan = await repo.getPlanByVersion(userId, projectId, version);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!plan) throw toApiError('NOT_FOUND');

  const parsed = PlanContentSchema.safeParse(plan.content);
  if (!parsed.success) {
    throw toApiError('VALIDATION_ERROR', {
      details: toZodFieldDetails(parsed.error.issues),
    });
  }

  const graph = buildWorkflowFromPlan(parsed.data);

  // Rebuilding keeps the progress of tasks that are still the same.
  let current: WorkflowResponse;
  try {
    current = await repo.readGraph(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  const previous = new Map(current.nodes.map((node) => [node.node_key, node]));
  for (const node of graph.nodes) {
    const before = previous.get(node.node_key);
    if (before?.title === node.title && taskStatus(before.data) !== 'todo') {
      node.data = { status: taskStatus(before.data) };
    }
  }
  return applyGraph(repo, userId, projectId, graph.nodes, graph.edges);
}

export async function setTaskStatus(
  repo: WorkflowRepo,
  userId: string,
  projectId: string,
  nodeKey: string,
  status: TaskStatus
): Promise<{ node: WorkflowNode }> {
  await assertOwned(repo, userId, projectId);
  let node: WorkflowNode | null;
  try {
    node = await repo.patchNodeData(userId, projectId, nodeKey, { status });
  } catch (error) {
    throw mapDbError(error, 'write');
  }
  if (!node) throw toApiError('NOT_FOUND');
  return { node };
}

const ProjectIdSchema = z.string().uuid();

export interface WorkflowRouteContext {
  params: Promise<{ projectId: string }>;
}

export interface WorkflowHandlerDeps {
  resolve: () => Promise<{ userId: string; repo: WorkflowRepo }>;
}

const defaultDeps: WorkflowHandlerDeps = {
  resolve: async () => {
    const client = await createSupabaseServerClient();
    const { user } = await requireSessionUser(client);
    return {
      userId: user.id,
      repo: createSupabaseWorkflowRepo(client),
    };
  },
};

function json(body: unknown, requestId: string, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
    },
  });
}

function invalidProjectId(requestId: string): Response {
  return errorResponse(
    toApiError('VALIDATION_ERROR', {
      status: 400,
      details: [{ path: 'path.projectId', message: 'Invalid project id.' }],
    }),
    requestId
  );
}

async function projectIdFrom(
  context: WorkflowRouteContext
): Promise<string | null> {
  const { projectId } = await context.params;
  return ProjectIdSchema.safeParse(projectId).success ? projectId : null;
}

export function createWorkflowHandlers(
  deps: WorkflowHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: WorkflowRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const result = await getWorkflow(repo, userId, id);
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function PUT(
    request: Request,
    context: WorkflowRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = SaveWorkflowRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await saveWorkflow(
        repo,
        userId,
        id,
        parsed.data.nodes,
        parsed.data.edges
      );
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET, PUT };
}

export function createWorkflowFromPlanHandlers(
  deps: WorkflowHandlerDeps = defaultDeps
) {
  async function POST(
    request: Request,
    context: WorkflowRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = WorkflowFromPlanRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await workflowFromPlan(
        repo,
        userId,
        id,
        parsed.data.version
      );
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { POST };
}

export function createTaskStatusHandlers(deps: WorkflowHandlerDeps = defaultDeps) {
  async function PATCH(
    request: Request,
    context: { params: Promise<{ projectId: string; nodeKey: string }> }
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const { nodeKey } = await context.params;
      if (!NODE_KEY_PATTERN.test(nodeKey)) {
        return errorResponse(toApiError('NOT_FOUND'), requestId);
      }

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = UpdateTaskStatusRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await setTaskStatus(repo, userId, id, nodeKey, parsed.data.status);
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { PATCH };
}
