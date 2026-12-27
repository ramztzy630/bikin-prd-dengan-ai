import { z } from 'zod';
import { toApiError, mapDbError, type ApiError, type ApiErrorCode } from './errors.ts';
import {
  errorResponse,
  generateRequestId,
  readJsonBody,
  requireJsonContentType,
} from './http.ts';
import { toZodFieldDetails } from './schemas.ts';
import { AI_LIMITS } from './limits.ts';
import { checkAiRateLimit } from './rate-limit.ts';
import {
  createSupabaseServerClient,
  requireUser as requireSessionUser,
} from './supabase.ts';
import { createCioraClient, type CioraClient } from './ciora.ts';
import {
  createSupabaseMessagesRepo,
  type MessagesRepo,
} from './messages-repo.ts';
import {
  buildMessagePrompt,
  MAX_CONTEXT_MESSAGES,
} from './ai/prompts/messages.ts';
import type {
  ListMessagesResponse,
  ProjectMessage,
  SendMessageResponse,
} from '../types/api.ts';

export const SendMessageRequestSchema = z.strictObject({
  content: z.string().trim().min(1).max(8_000),
});

export const ListMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

const ProjectIdSchema = z.string().uuid();

export interface SendMessageDeps {
  repo: MessagesRepo;
  checkRateLimit: () => Promise<void>;
  ciora: CioraClient;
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

function json(
  body: unknown,
  requestId: string,
  status: number
): Response {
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

export async function listMessages(
  repo: MessagesRepo,
  userId: string,
  projectId: string,
  limit: number
): Promise<ListMessagesResponse> {
  let owned: boolean;
  try {
    owned = await repo.projectExists(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!owned) throw toApiError('NOT_FOUND');

  try {
    const messages = await repo.list(userId, projectId, limit);
    return { messages };
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

const PASSTHROUGH_CODES: ApiErrorCode[] = [
  'AI_TIMEOUT',
  'AI_PROVIDER_ERROR',
  'AI_INVALID_OUTPUT',
  'CONFIGURATION_ERROR',
];

async function completeWithSafeErrors(
  complete: () => Promise<string>
): Promise<string> {
  try {
    return await complete();
  } catch (error) {
    const code = (error as Partial<ApiError> | null)?.code;
    if (code && PASSTHROUGH_CODES.includes(code)) {
      throw toApiError(code);
    }
    throw toApiError('AI_PROVIDER_ERROR');
  }
}

export async function sendMessage(
  { repo, checkRateLimit, ciora }: SendMessageDeps,
  userId: string,
  projectId: string,
  content: string
): Promise<SendMessageResponse> {
  const parsed = SendMessageRequestSchema.safeParse({ content });
  if (!parsed.success) {
    throw toApiError('VALIDATION_ERROR', {
      details: toZodFieldDetails(parsed.error.issues),
    });
  }
  const trimmed = parsed.data.content;

  let owned: boolean;
  try {
    owned = await repo.projectExists(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!owned) throw toApiError('NOT_FOUND');

  await checkRateLimit();

  let history: ProjectMessage[];
  let project;
  try {
    project = await repo.getProject(userId, projectId);
    history = await repo.listRecent(
      userId,
      projectId,
      MAX_CONTEXT_MESSAGES
    );
  } catch (error) {
    throw mapDbError(error, 'read');
  }

  if (!project) throw toApiError('NOT_FOUND');
  const context = project;

  const assistantText = await completeWithSafeErrors(() =>
    ciora.complete(buildMessagePrompt(history, trimmed, context))
  );

  if (assistantText.trim().length === 0) {
    throw toApiError('AI_INVALID_OUTPUT');
  }

  try {
    return await repo.insert(userId, projectId, [
      { role: 'user', content: trimmed },
      { role: 'assistant', content: assistantText },
    ]);
  } catch (error) {
    throw mapDbError(error, 'write');
  }
}

export interface MessagesRouteContext {
  params: Promise<{ projectId: string }>;
}

export interface MessagesHandlerDeps {
  resolve: () => Promise<{
    userId: string;
    repo: MessagesRepo;
    checkRateLimit: () => Promise<void>;
    ciora: CioraClient;
  }>;
}

const defaultDeps: MessagesHandlerDeps = {
  resolve: async () => {
    const client = await createSupabaseServerClient();
    const { user } = await requireSessionUser(client);
    return {
      userId: user.id,
      repo: createSupabaseMessagesRepo(client),
      checkRateLimit: () => checkAiRateLimit(client, 'messages'),
      ciora: createCioraClient({
        timeoutMs: AI_LIMITS.providerTimeoutMs.messages,
      }),
    };
  },
};

async function projectIdFrom(
  context: MessagesRouteContext
): Promise<string | null> {
  const { projectId } = await context.params;
  return ProjectIdSchema.safeParse(projectId).success ? projectId : null;
}

export function createMessagesHandlers(
  deps: MessagesHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: MessagesRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const { userId, repo } = await deps.resolve();

      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const raw = Object.fromEntries(new URL(request.url).searchParams);
      const parsed = ListMessagesQuerySchema.safeParse(raw);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await listMessages(repo, userId, id, parsed.data.limit);
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function POST(
    request: Request,
    context: MessagesRouteContext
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

      const parsed = SendMessageRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await sendMessage(
        { repo, checkRateLimit, ciora },
        userId,
        id,
        parsed.data.content
      );
      return json(result, requestId, 201);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET, POST };
}
