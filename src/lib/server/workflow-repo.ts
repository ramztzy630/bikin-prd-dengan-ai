import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Plan,
  WorkflowEdge,
  WorkflowEdgeInput,
  WorkflowNode,
  WorkflowNodeInput,
  WorkflowViewport,
} from '../types/api.ts';

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport: WorkflowViewport | null;
}

export interface WorkflowRepo {
  projectExists(userId: string, projectId: string): Promise<boolean>;
  getPlanByVersion(
    userId: string,
    projectId: string,
    version: number
  ): Promise<Plan | null>;
  readGraph(userId: string, projectId: string): Promise<WorkflowGraph>;
  /** Merges `patch` into one node's data. Returns null when the node is gone. */
  patchNodeData(
    userId: string,
    projectId: string,
    nodeKey: string,
    patch: Record<string, unknown>
  ): Promise<WorkflowNode | null>;
  saveWorkflow(
    userId: string,
    projectId: string,
    nodes: WorkflowNodeInput[],
    edges: WorkflowEdgeInput[]
  ): Promise<void>;
}

export function createSupabaseWorkflowRepo(
  client: SupabaseClient
): WorkflowRepo {
  return {
    async projectExists(userId, projectId) {
      const { data, error } = await client
        .from('projects')
        .select('id')
        .eq('id', projectId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },

    async getPlanByVersion(userId, projectId, version) {
      const { data, error } = await client
        .from('plans')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('version', version)
        .maybeSingle();
      if (error) throw error;
      return (data as Plan | null) ?? null;
    },

    async readGraph(userId, projectId) {
      const project = await client
        .from('projects')
        .select('workflow_viewport')
        .eq('id', projectId)
        .eq('user_id', userId)
        .maybeSingle();
      if (project.error) throw project.error;

      const nodes = await client
        .from('workflow_nodes')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('node_key', { ascending: true });
      if (nodes.error) throw nodes.error;

      const edges = await client
        .from('workflow_edges')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('edge_key', { ascending: true });
      if (edges.error) throw edges.error;

      return {
        nodes: (nodes.data ?? []) as WorkflowNode[],
        edges: (edges.data ?? []) as WorkflowEdge[],
        viewport:
          (project.data as { workflow_viewport: WorkflowViewport | null } | null)
            ?.workflow_viewport ?? null,
      };
    },

    async patchNodeData(userId, projectId, nodeKey, patch) {
      const current = await client
        .from('workflow_nodes')
        .select('data')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('node_key', nodeKey)
        .maybeSingle();
      if (current.error) throw current.error;
      if (!current.data) return null;

      const { data, error } = await client
        .from('workflow_nodes')
        .update({ data: { ...current.data.data, ...patch } })
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('node_key', nodeKey)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return (data as WorkflowNode | null) ?? null;
    },

    async saveWorkflow(userId, projectId, nodes, edges) {
      const { error } = await client.rpc('save_workflow', {
        p_project_id: projectId,
        p_nodes: nodes,
        p_edges: edges,
      });
      if (error) throw error;
    },
  };
}
