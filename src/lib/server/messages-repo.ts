import type { SupabaseClient } from '@supabase/supabase-js';
import type { MessagePromptProject } from './ai/prompts/messages.ts';
import type { MessageRole, ProjectMessage } from '../types/api.ts';

export interface MessageInsertRow {
  role: MessageRole;
  content: string;
}

export interface MessagesRepo {
  getProject(userId: string, projectId: string): Promise<MessagePromptProject | null>;
  projectExists(userId: string, projectId: string): Promise<boolean>;
  list(userId: string, projectId: string, limit: number): Promise<ProjectMessage[]>;
  listRecent(
    userId: string,
    projectId: string,
    limit: number
  ): Promise<ProjectMessage[]>;
  insert(
    userId: string,
    projectId: string,
    rows: MessageInsertRow[]
  ): Promise<{ userMessage: ProjectMessage; assistantMessage: ProjectMessage }>;
}

export function createSupabaseMessagesRepo(
  client: SupabaseClient
): MessagesRepo {
  return {
    async getProject(userId, projectId) {
      const { data, error } = await client
        .from('projects')
        .select('name, idea, description')
        .eq('id', projectId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data as MessagePromptProject | null;
    },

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

    async list(userId, projectId, limit) {
      const { data, error } = await client
        .from('project_messages')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as ProjectMessage[];
    },

    async listRecent(userId, projectId, limit) {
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

    async insert(userId, projectId, rows) {
      const { data, error } = await client
        .from('project_messages')
        .insert(
          rows.map((row) => ({
            project_id: projectId,
            user_id: userId,
            role: row.role,
            content: row.content,
          }))
        )
        .select('*');
      if (error) throw error;

      const inserted = (data ?? []) as ProjectMessage[];
      const userMessage = inserted.find((row) => row.role === 'user');
      const assistantMessage = inserted.find((row) => row.role === 'assistant');
      if (!userMessage || !assistantMessage) throw { code: 'XX000' };
      return { userMessage, assistantMessage };
    },
  };
}
