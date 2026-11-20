import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DocumentType,
  Plan,
  ProjectDocument,
  ProjectMessage,
} from '../types/api.ts';

export interface DocumentProject {
  id: string;
  name: string;
  idea: string | null;
  description: string | null;
}

export interface DocumentVersionRow {
  file_name: string;
  version: number;
}

export interface DocumentsWorkflowNode {
  node_key: string;
  node_type: string;
  title: string;
  phase: string | null;
}

export interface DocumentsWorkflowSummary {
  nodes: DocumentsWorkflowNode[];
  edgeCount: number;
}

export interface DocumentUpsertRow {
  file_name: DocumentType;
  content: string;
  version: number;
}

export interface DocumentUpdateRow {
  content: string;
  file_name: DocumentType;
  version: number;
}

export interface DocumentMetadata {
  id: string;
  project_id: string;
  user_id: string;
  file_name: string;
  version: number;
  updated_at: string;
}

export interface DocumentsRepo {
  projectExists(userId: string, projectId: string): Promise<boolean>;
  getProject(userId: string, projectId: string): Promise<DocumentProject | null>;
  getLatestPlan(userId: string, projectId: string): Promise<Plan | null>;
  getWorkflowSummary(
    userId: string,
    projectId: string
  ): Promise<DocumentsWorkflowSummary>;
  listRecentMessages(
    userId: string,
    projectId: string,
    limit: number
  ): Promise<ProjectMessage[]>;
  list(userId: string, projectId: string): Promise<DocumentMetadata[]>;
  getById(
    userId: string,
    projectId: string,
    documentId: string
  ): Promise<ProjectDocument | null>;
  getByFileName(
    userId: string,
    projectId: string,
    fileName: string
  ): Promise<ProjectDocument | null>;
  listAll(userId: string, projectId: string): Promise<ProjectDocument[]>;
  listVersions(
    userId: string,
    projectId: string
  ): Promise<DocumentVersionRow[]>;
  upsertMany(
    userId: string,
    projectId: string,
    rows: DocumentUpsertRow[]
  ): Promise<ProjectDocument[]>;
  update(
    userId: string,
    projectId: string,
    documentId: string,
    row: DocumentUpdateRow
  ): Promise<ProjectDocument | null>;
}

export function createSupabaseDocumentsRepo(
  client: SupabaseClient
): DocumentsRepo {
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

    async getProject(userId, projectId) {
      const { data, error } = await client
        .from('projects')
        .select('id, name, idea, description')
        .eq('id', projectId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return (data as DocumentProject | null) ?? null;
    },

    async getLatestPlan(userId, projectId) {
      const { data, error } = await client
        .from('plans')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as Plan | null) ?? null;
    },

    async getWorkflowSummary(userId, projectId) {
      const nodes = await client
        .from('workflow_nodes')
        .select('node_key, node_type, title, phase')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('node_key', { ascending: true });
      if (nodes.error) throw nodes.error;

      const edges = await client
        .from('workflow_edges')
        .select('id', { count: 'exact', head: true })
        .eq('project_id', projectId)
        .eq('user_id', userId);
      if (edges.error) throw edges.error;

      return {
        nodes: (nodes.data ?? []) as DocumentsWorkflowNode[],
        edgeCount: edges.count ?? 0,
      };
    },

    async listRecentMessages(userId, projectId, limit) {
      const { data, error } = await client
        .from('project_messages')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return ((data ?? []) as ProjectMessage[]).reverse();
    },

    async list(userId, projectId) {
      const { data, error } = await client
        .from('project_documents')
        .select('id, project_id, user_id, file_name, version, updated_at')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('file_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as DocumentMetadata[];
    },

    async getById(userId, projectId, documentId) {
      const { data, error } = await client
        .from('project_documents')
        .select('*')
        .eq('id', documentId)
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return (data as ProjectDocument | null) ?? null;
    },

    async getByFileName(userId, projectId, fileName) {
      const { data, error } = await client
        .from('project_documents')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('file_name', fileName)
        .maybeSingle();
      if (error) throw error;
      return (data as ProjectDocument | null) ?? null;
    },

    async listAll(userId, projectId) {
      const { data, error } = await client
        .from('project_documents')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('file_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as ProjectDocument[];
    },

    async listVersions(userId, projectId) {
      const { data, error } = await client
        .from('project_documents')
        .select('file_name, version')
        .eq('project_id', projectId)
        .eq('user_id', userId);
      if (error) throw error;
      return (data ?? []) as DocumentVersionRow[];
    },

    async upsertMany(userId, projectId, rows) {
      const { data, error } = await client
        .from('project_documents')
        .upsert(
          rows.map((row) => ({
            project_id: projectId,
            user_id: userId,
            file_name: row.file_name,
            content: row.content,
            version: row.version,
          })),
          { onConflict: 'project_id,file_name' }
        )
        .select('*');
      if (error) throw error;
      return (data ?? []) as ProjectDocument[];
    },

    async update(userId, projectId, documentId, row) {
      const { data, error } = await client
        .from('project_documents')
        .update({
          content: row.content,
          file_name: row.file_name,
          version: row.version,
        })
        .eq('id', documentId)
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return (data as ProjectDocument | null) ?? null;
    },
  };
}
