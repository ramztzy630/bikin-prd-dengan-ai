import { apiFetch } from './client.ts';
import type {
  CreateProjectRequest,
  Project,
  UpdateProjectRequest,
} from '../types/api.ts';

const projectPath = (projectId: string) =>
  `/api/projects/${encodeURIComponent(projectId)}`;

export async function createProject(input: CreateProjectRequest): Promise<Project> {
  const { project } = await apiFetch<{ project: Project }>('/api/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return project;
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectRequest
): Promise<Project> {
  const { project } = await apiFetch<{ project: Project }>(projectPath(projectId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return project;
}

export async function deleteProject(projectId: string): Promise<void> {
  await apiFetch<void>(projectPath(projectId), { method: 'DELETE' });
}
