import { mapDbError, toApiError } from './errors.ts';
import type {
  Project,
  ListProjectsResponse,
} from '../types/api.ts';
import type {
  ProjectsRepo,
  ProjectCreateInput,
  ProjectUpdatePatch,
} from './projects-repo.ts';

export interface ListProjectsQuery {
  limit: number;
  offset: number;
}

export async function listProjects(
  repo: ProjectsRepo,
  userId: string,
  { limit, offset }: ListProjectsQuery
): Promise<ListProjectsResponse> {
  try {
    const rows = await repo.list(userId, offset, limit + 1);
    return {
      projects: rows.slice(0, limit),
      nextOffset: rows.length > limit ? offset + limit : null,
    };
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

export async function createProject(
  repo: ProjectsRepo,
  userId: string,
  input: ProjectCreateInput
): Promise<Project> {
  try {
    return await repo.create(userId, input);
  } catch (error) {
    throw mapDbError(error, 'write');
  }
}

export async function getProject(
  repo: ProjectsRepo,
  userId: string,
  id: string
): Promise<Project> {
  let project: Project | null;
  try {
    project = await repo.get(userId, id);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!project) throw toApiError('NOT_FOUND');
  return project;
}

export async function updateProject(
  repo: ProjectsRepo,
  userId: string,
  id: string,
  patch: ProjectUpdatePatch
): Promise<Project> {
  let project: Project | null;
  try {
    project = await repo.update(userId, id, patch);
  } catch (error) {
    throw mapDbError(error, 'write');
  }
  if (!project) throw toApiError('NOT_FOUND');
  return project;
}

export async function deleteProject(
  repo: ProjectsRepo,
  userId: string,
  id: string
): Promise<void> {
  let removed: boolean;
  try {
    removed = await repo.remove(userId, id);
  } catch (error) {
    throw mapDbError(error, 'write');
  }
  if (!removed) throw toApiError('NOT_FOUND');
}
