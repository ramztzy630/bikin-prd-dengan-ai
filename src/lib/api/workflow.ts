import { apiFetch } from './client.ts';
import type { GetWorkflowResponse } from '../types/api.ts';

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
