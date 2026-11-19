import { z } from 'zod';
import { mapDbError, toApiError, type ApiError } from './errors.ts';
import {
  errorResponse,
  generateRequestId,
  readJsonBody,
  requireJsonContentType,
} from './http.ts';
import {
  GeneratePlanRequestSchema,
  toZodFieldDetails,
} from './schemas.ts';
import { AI_LIMITS } from './limits.ts';
import { checkAiRateLimit } from './rate-limit.ts';
import {
  createSupabaseServerClient,
  requireUser as requireSessionUser,
} from './supabase.ts';
import { createCioraClient, type CioraClient } from './ciora.ts';
import type { Plan, PlanSummary } from '../types/api.ts';
import {
  createSupabasePlansRepo,
  type PlansRepo,
} from './plans-repo.ts';
import {
  buildPlanPrompt,
  MAX_PLAN_CONTEXT_MESSAGES,
} from './ai/prompts/plans.ts';
import { parseAiJson } from './ai/parse.ts';
import { PlanOutputSchema } from './ai/output-schemas.ts';

export interface PlansServiceDeps {
  repo: PlansRepo;
  checkRateLimit: () => Promise<void>;
  ciora: CioraClient;
}

export interface GeneratePlanResponse {
  plan: Plan;
}

export interface ListPlansResponse {
  plans: PlanSummary[];
}

export interface GetPlanVersionResponse {
  plan: Plan;
}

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

const PASSTHROUGH_CODES = [
  'AI_TIMEOUT',
  'AI_PROVIDER_ERROR',
  'AI_INVALID_OUTPUT',
  'CONFIGURATION_ERROR',
] as const;

async function completeWithSafeErrors(
  complete: () => Promise<string>
): Promise<string> {
  try {
    return await complete();
  } catch (error) {
    const code = (error as Partial<ApiError> | null)?.code;
    if (
      code &&
      (PASSTHROUGH_CODES as readonly string[]).includes(code)
    ) {
      throw toApiError(code as (typeof PASSTHROUGH_CODES)[number]);
    }
    throw toApiError('AI_PROVIDER_ERROR');
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    (error as { code?: unknown }).code === '23505'
  );
}

async function assertOwned(
  repo: PlansRepo,
  userId: string,
  projectId: string
): Promise<void> {
  let owned: boolean;
  try {
    owned = await repo.projectExists(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!owned) throw toApiError('NOT_FOUND');
}

export async function listPlans(
  repo: PlansRepo,
  userId: string,
  projectId: string
): Promise<ListPlansResponse> {
  await assertOwned(repo, userId, projectId);
  try {
    return { plans: await repo.list(userId, projectId) };
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

const VERSION_PATTERN = /^[1-9]\d*$/;

export async function getPlanVersion(
  repo: PlansRepo,
  userId: string,
  projectId: string,
  rawVersion: string
): Promise<GetPlanVersionResponse> {
  if (!VERSION_PATTERN.test(rawVersion)) {
    throw toApiError('VALIDATION_ERROR', {
      status: 400,
      details: [
        { path: 'path.version', message: 'Version must be a positive integer.' },
      ],
    });
  }
  const version = Number(rawVersion);

  await assertOwned(repo, userId, projectId);

  let plan: Plan | null;
  try {
    plan = await repo.getByVersion(userId, projectId, version);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!plan) throw toApiError('NOT_FOUND');
  return { plan };
}

export async function generatePlan(
  { repo, checkRateLimit, ciora }: PlansServiceDeps,
  userId: string,
  projectId: string,
  instructions?: string
): Promise<GeneratePlanResponse> {
  await assertOwned(repo, userId, projectId);

  await checkRateLimit();

  let project;
  let history;
  let previousPlan;
  try {
    project = await repo.getProject(userId, projectId);
    history = await repo.listRecentMessages(
      userId,
      projectId,
      MAX_PLAN_CONTEXT_MESSAGES
    );
    previousPlan = await repo.getLatest(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!project) throw toApiError('NOT_FOUND');

  const raw = await completeWithSafeErrors(() =>
    ciora.complete(
      buildPlanPrompt(project, history, instructions, previousPlan?.content)
    )
  );

  const output = parseAiJson(raw, PlanOutputSchema);

  let max: number;
  try {
    max = await repo.getMaxVersion(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }

  let version = max + 1;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const plan = await repo.insert(userId, projectId, {
        version,
        content: output.content,
        assumptions: output.assumptions,
      });
      return { plan };
    } catch (error) {
      if (isUniqueViolation(error)) {
        if (attempt === 0) {
          try {
            max = await repo.getMaxVersion(userId, projectId);
          } catch (readError) {
            throw mapDbError(readError, 'read');
          }
          version = max + 1;
          continue;
        }
        throw toApiError('CONFLICT');
      }
      throw mapDbError(error, 'write');
    }
  }
  throw toApiError('CONFLICT');
}

const ProjectIdSchema = z.string().uuid();

export interface PlansRouteContext {
  params: Promise<{ projectId: string; version?: string }>;
}

export interface PlansHandlerDeps {
  resolve: () => Promise<{
    userId: string;
    repo: PlansRepo;
    checkRateLimit: () => Promise<void>;
    ciora: CioraClient;
  }>;
}

const defaultDeps: PlansHandlerDeps = {
  resolve: async () => {
    const client = await createSupabaseServerClient();
    const { user } = await requireSessionUser(client);
    return {
      userId: user.id,
      repo: createSupabasePlansRepo(client),
      checkRateLimit: () => checkAiRateLimit(client, 'plans_generate'),
      ciora: createCioraClient({
        timeoutMs: AI_LIMITS.providerTimeoutMs.plans,
      }),
    };
  },
};

function json(body: unknown, requestId: string, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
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

async function projectIdFrom(
  context: PlansRouteContext
): Promise<string | null> {
  const { projectId } = await context.params;
  return ProjectIdSchema.safeParse(projectId).success ? projectId : null;
}

export function createPlansHandlers(
  deps: PlansHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: PlansRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const result = await listPlans(repo, userId, id);
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET };
}

export function createPlanGenerateHandlers(
  deps: PlansHandlerDeps = defaultDeps
) {
  async function POST(
    request: Request,
    context: PlansRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo, checkRateLimit, ciora } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = GeneratePlanRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await generatePlan(
        { repo, checkRateLimit, ciora },
        userId,
        id,
        parsed.data.instructions
      );
      return json(result, requestId, 201);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { POST };
}

export function createPlanVersionHandlers(
  deps: PlansHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: PlansRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const { version } = await context.params;
      const result = await getPlanVersion(repo, userId, id, version ?? '');
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET };
}
