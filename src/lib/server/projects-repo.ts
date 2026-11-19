import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Project,
  ProjectStatus,
  WorkflowViewport,
} from '../types/api.ts';

export interface ProjectCreateInput {
  name: string;
  idea?: string | null;
  description?: string | null;
  status?: ProjectStatus;
}

export interface ProjectUpdatePatch {
  name?: string;
  idea?: string | null;
  description?: string | null;
  status?: ProjectStatus;
  workflow_viewport?: WorkflowViewport | null;
}

export interface ProjectsRepo {
  list(userId: string, offset: number, limit: number): Promise<Project[]>;
  create(userId: string, input: ProjectCreateInput): Promise<Project>;
  get(userId: string, id: string): Promise<Project | null>;
  update(
    userId: string,
    id: string,
    patch: ProjectUpdatePatch
  ): Promise<Project | null>;
  remove(userId: string, id: string): Promise<boolean>;
}

export function createSupabaseProjectsRepo(
  client: SupabaseClient
): ProjectsRepo {
  return {
    async list(userId, offset, limit) {
      const { data, error } = await client
        .from('projects')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);
      if (error) throw error;
      return (data ?? []) as Project[];
    },

    async create(userId, input) {
      const { data, error } = await client
        .from('projects')
        .insert({ ...input, user_id: userId })
        .select('*')
        .single();
      if (error) throw error;
      return data as Project;
    },

    async get(userId, id) {
      const { data, error } = await client
        .from('projects')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return (data as Project | null) ?? null;
    },

    async update(userId, id, patch) {
      const { data, error } = await client
        .from('projects')
        .update(patch)
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return (data as Project | null) ?? null;
    },

    async remove(userId, id) {
      const { data, error } = await client
        .from('projects')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },
  };
}
