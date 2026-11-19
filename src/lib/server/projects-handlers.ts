import { z } from 'zod';
import {
  generateRequestId,
  errorResponse,
  requireJsonContentType,
  readJsonBody,
} from './http.ts';
import { toApiError, type ApiError } from './errors.ts';
import {
  CreateProjectRequestSchema,
  ListProjectsQuerySchema,
  UpdateProjectRequestSchema,
  toZodFieldDetails,
} from './schemas.ts';
import {
  createSupabaseServerClient,
  requireUser as requireSessionUser,
} from './supabase.ts';
import {
  createSupabaseProjectsRepo,
  type ProjectsRepo,
} from './projects-repo.ts';
import {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  type ListProjectsQuery,
} from './projects.ts';

export interface ProjectRouteDeps {
  requireUser: () => Promise<{ userId: string; repo: ProjectsRepo }>;
}

export interface ProjectRouteContext {
  params: Promise<{ projectId: string }>;
}

const defaultDeps: ProjectRouteDeps = {
  requireUser: async () => {
    const client = await createSupabaseServerClient();
    const { user } = await requireSessionUser(client);
    return { userId: user.id, repo: createSupabaseProjectsRepo(client) };
  },
};

const ProjectIdSchema = z.string().uuid();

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

function json(
  body: unknown,
  requestId: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
      ...headers,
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

export function createProjectsHandlers(deps: ProjectRouteDeps = defaultDeps) {
  async function GET(request: Request): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.requireUser();
      const raw = Object.fromEntries(new URL(request.url).searchParams);
      const parsed = ListProjectsQuerySchema.safeParse(raw);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }
      const result = await listProjects(
        repo,
        userId,
        parsed.data as ListProjectsQuery
      );
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function POST(request: Request): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.requireUser();

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = CreateProjectRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const project = await createProject(repo, userId, parsed.data);
      return json({ project }, requestId, 201, {
        Location: `/api/projects/${project.id}`,
      });
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET, POST };
}

export function createProjectHandlers(deps: ProjectRouteDeps = defaultDeps) {
  async function projectIdFrom(
    context: ProjectRouteContext
  ): Promise<string | null> {
    const { projectId } = await context.params;
    return ProjectIdSchema.safeParse(projectId).success ? projectId : null;
  }

  async function GET(
    request: Request,
    context: ProjectRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.requireUser();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const project = await getProject(repo, userId, id);
      return json({ project }, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function PATCH(
    request: Request,
    context: ProjectRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.requireUser();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = UpdateProjectRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const project = await updateProject(repo, userId, id, parsed.data);
      return json({ project }, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function DELETE(
    request: Request,
    context: ProjectRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.requireUser();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      await deleteProject(repo, userId, id);
      return new Response(null, {
        status: 204,
        headers: {
          'Cache-Control': 'no-store',
          'X-Request-Id': requestId,
        },
      });
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET, PATCH, DELETE };
}
