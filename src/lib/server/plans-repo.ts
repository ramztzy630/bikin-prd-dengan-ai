import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Plan,
  PlanContent,
  ProjectMessage,
} from '../types/api.ts';

export interface PlanProject {
  id: string;
  name: string;
  idea: string | null;
  description: string | null;
}

export interface PlanListRow {
  id: string;
  project_id: string;
  user_id: string;
  version: number;
  created_at: string;
}

export interface PlanInsertRow {
  version: number;
  content: PlanContent;
  assumptions: string[];
}

export interface PlansRepo {
  projectExists(userId: string, projectId: string): Promise<boolean>;
  getProject(userId: string, projectId: string): Promise<PlanProject | null>;
  listRecentMessages(
    userId: string,
    projectId: string,
    limit: number
  ): Promise<ProjectMessage[]>;
  list(userId: string, projectId: string): Promise<PlanListRow[]>;
  getByVersion(
    userId: string,
    projectId: string,
    version: number
  ): Promise<Plan | null>;
  getLatest(userId: string, projectId: string): Promise<Plan | null>;
  getMaxVersion(userId: string, projectId: string): Promise<number>;
  insert(
    userId: string,
    projectId: string,
    row: PlanInsertRow
  ): Promise<Plan>;
}

export function createSupabasePlansRepo(client: SupabaseClient): PlansRepo {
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
      return (data as PlanProject | null) ?? null;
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
        .from('plans')
        .select('id, project_id, user_id, version, created_at')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('version', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PlanListRow[];
    },

    async getByVersion(userId, projectId, version) {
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

    async getLatest(userId, projectId) {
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

    async getMaxVersion(userId, projectId) {
      const { data, error } = await client
        .from('plans')
        .select('version')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as { version: number } | null)?.version ?? 0;
    },

    async insert(userId, projectId, row) {
      const { data, error } = await client
        .from('plans')
        .insert({
          project_id: projectId,
          user_id: userId,
          version: row.version,
          content: row.content,
          assumptions: row.assumptions,
        })
        .select('*')
        .single();
      if (error) throw error;
      return data as Plan;
    },
  };
}
