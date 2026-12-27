import { apiFetch } from './client.ts';
import type { TaskStatus } from '../tasks.ts';
import type {
  GetWorkflowResponse,
  NodeType,
  SaveWorkflowRequest,
  WorkflowNode,
} from '../types/api.ts';

type WorkflowNodeInput = {
  node_key: string;
  position: { x: number; y: number };
  node_type: string;
  title: string;
  description: string | null;
  phase: string | null;
  data: Record<string, unknown>;
};

type WorkflowEdgeInput = {
  edge_key: string;
  source_node_key: string;
  target_node_key: string;
};

export function mapWorkflowToReactFlow(nodes: WorkflowNodeInput[], edges: WorkflowEdgeInput[]) {
  return {
    nodes: nodes.map((node) => ({
      id: node.node_key,
      position: { ...node.position },
      data: { title: node.title, description: node.description, phase: node.phase, node_type: node.node_type, ...node.data },
    })),
    edges: edges
      .filter((edge) => edge.source_node_key !== edge.target_node_key)
      .map((edge) => ({ id: edge.edge_key, source: edge.source_node_key, target: edge.target_node_key })),
  };
}

export function workflowErrorMessage({ code }: { code?: string; status?: number }): string {
  switch (code) {
    case 'NOT_FOUND': return 'Plan tidak ditemukan. Coba muat ulang halaman.';
    case 'VALIDATION_ERROR': return 'Plan belum bisa diubah menjadi alur kerja. Periksa isi plan lalu coba lagi.';
    case 'CONFLICT': return 'Alur kerja sedang diubah. Muat ulang lalu coba lagi.';
    default: return 'Terjadi kesalahan. Coba lagi.';
  }
}

export function createOverwriteConfirmation(send: () => void): (choice: boolean) => void {
  return (choice) => {
    if (choice) send();
  };
}

export async function getWorkflow(projectId: string): Promise<GetWorkflowResponse> {
  return apiFetch<GetWorkflowResponse>(`/api/projects/${encodeURIComponent(projectId)}/workflow`);
}

export async function createWorkflowFromPlan(
  projectId: string,
  version: number
): Promise<GetWorkflowResponse> {
  return apiFetch<GetWorkflowResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/workflow/from-plan`,
    { method: 'POST', body: JSON.stringify({ version }) }
  );
}

export const UNTITLED_NODE = 'Tanpa judul';

export interface CanvasNode {
  id: string;
  position: { x: number; y: number };
  data: {
    title: string;
    description: string | null;
    phase: string | null;
    node_type: NodeType;
    /** The stored `data` object, sent back unchanged. */
    extra: Record<string, unknown>;
  };
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  data?: Record<string, unknown>;
}

/** Full snapshot for PUT /workflow. Edges without both endpoints are dropped. */
export function toSaveWorkflowRequest(
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): SaveWorkflowRequest {
  const keys = new Set(nodes.map((node) => node.id));
  return {
    nodes: nodes.map((node) => ({
      node_key: node.id,
      node_type: node.data.node_type,
      title: node.data.title.trim() || UNTITLED_NODE,
      description: node.data.description?.trim() ? node.data.description : null,
      phase: node.data.phase,
      position: { x: node.position.x, y: node.position.y },
      data: node.data.extra,
    })),
    edges: edges
      .filter((edge) => keys.has(edge.source) && keys.has(edge.target))
      .map((edge) => ({
        edge_key: edge.id,
        source_node_key: edge.source,
        target_node_key: edge.target,
        data: edge.data ?? {},
      })),
  };
}

export function canConnect(
  edges: Array<{ source: string; target: string }>,
  source: string,
  target: string
): boolean {
  return (
    source !== target &&
    !edges.some((edge) => edge.source === source && edge.target === target)
  );
}

export async function saveWorkflow(
  projectId: string,
  graph: SaveWorkflowRequest
): Promise<GetWorkflowResponse> {
  return apiFetch<GetWorkflowResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/workflow`,
    { method: 'PUT', body: JSON.stringify(graph) }
  );
}

export async function updateTaskStatus(
  projectId: string,
  nodeKey: string,
  status: TaskStatus
): Promise<{ node: WorkflowNode }> {
  return apiFetch<{ node: WorkflowNode }>(
    `/api/projects/${encodeURIComponent(projectId)}/workflow/nodes/${encodeURIComponent(nodeKey)}`,
    { method: 'PATCH', body: JSON.stringify({ status }) }
  );
}
