import { z } from 'zod';
import { mapDbError, toApiError, type ApiError } from './errors.ts';
import {
  errorResponse,
  generateRequestId,
  readJsonBody,
  requireJsonContentType,
} from './http.ts';
import {
  ExportDocumentsQuerySchema,
  GenerateDocumentsRequestSchema,
  UpdateDocumentRequestSchema,
  toZodFieldDetails,
} from './schemas.ts';
import { AI_LIMITS } from './limits.ts';
import { checkAiRateLimit } from './rate-limit.ts';
import {
  createSupabaseServerClient,
  requireUser as requireSessionUser,
} from './supabase.ts';
import { createCioraClient, type CioraClient } from './ciora.ts';
import {
  createSupabaseDocumentsRepo,
  type DocumentsRepo,
} from './documents-repo.ts';
import {
  buildDocumentsPrompt,
  MAX_DOCUMENT_CONTEXT_MESSAGES,
} from './ai/prompts/documents.ts';
import { parseAiJson } from './ai/parse.ts';
import { DocumentsOutputSchema } from './ai/output-schemas.ts';
import {
  getTemplateDocument,
  isTemplateDocumentType,
} from './document-templates.ts';
import { validateFileName } from './file-names.ts';
import { buildZip, type ZipEntry } from './zip.ts';
import type {
  DocumentType,
  GenerateDocumentsResponse,
  GetDocumentResponse,
  ListDocumentsResponse,
  ProjectDocument,
  UpdateDocumentRequest,
  UpdateDocumentResponse,
} from '../types/api.ts';

export type DocumentsRateLimitRoute =
  | 'documents_generate'
  | 'documents_export';

export type ZipBuilder = (entries: ZipEntry[]) => Uint8Array;

export interface DocumentsServiceDeps {
  repo: DocumentsRepo;
  checkRateLimit: (route: DocumentsRateLimitRoute) => Promise<void>;
  ciora: CioraClient;
  zipBuilder: ZipBuilder;
}

export interface ExportDocumentsResponse {
  zip: Uint8Array;
  fileName: string;
}

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/,
  /\bsb_secret_[A-Za-z0-9_-]{16,}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\bghp_[A-Za-z0-9]{30,}\b/,
];

export function hasSecretLikeValue(content: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(content));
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
  repo: DocumentsRepo,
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

function validationError(path: string, message: string): ApiError {
  return toApiError('VALIDATION_ERROR', {
    details: [{ path, message }],
  });
}

export async function generateDocuments(
  { repo, checkRateLimit, ciora }: DocumentsServiceDeps,
  userId: string,
  projectId: string,
  types: DocumentType[]
): Promise<GenerateDocumentsResponse> {
  await assertOwned(repo, userId, projectId);

  const aiTypes = types.filter((type) => !isTemplateDocumentType(type));
  if (aiTypes.length > 0) await checkRateLimit('documents_generate');

  const generated = new Map<DocumentType, string>();

  if (aiTypes.length > 0) {
    let project;
    let latestPlan;
    let workflow;
    let history;
    try {
      project = await repo.getProject(userId, projectId);
      latestPlan = await repo.getLatestPlan(userId, projectId);
      workflow = await repo.getWorkflowSummary(userId, projectId);
      history = await repo.listRecentMessages(
        userId,
        projectId,
        MAX_DOCUMENT_CONTEXT_MESSAGES
      );
    } catch (error) {
      throw mapDbError(error, 'read');
    }
    if (!project) throw toApiError('NOT_FOUND');

    const raw = await completeWithSafeErrors(() =>
      ciora.complete(
        buildDocumentsPrompt(
          project,
          aiTypes,
          latestPlan?.content ?? null,
          workflow,
          history
        )
      )
    );

    const output = parseAiJson(raw, DocumentsOutputSchema);
    const byName = new Map(
      output.documents.map((document) => [
        document.file_name,
        document.content,
      ])
    );

    for (const type of aiTypes) {
      const content = byName.get(type);
      if (content === undefined) throw toApiError('AI_INVALID_OUTPUT');
      generated.set(type, content);
    }
  }

  for (const type of types) {
    if (isTemplateDocumentType(type)) {
      generated.set(type, getTemplateDocument(type));
    }
  }

  for (const [fileName, content] of generated) {
    if (!validateFileName(fileName) || hasSecretLikeValue(content)) {
      throw toApiError('AI_INVALID_OUTPUT');
    }
  }

  let versions;
  try {
    versions = await repo.listVersions(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  const versionByFile = new Map(
    versions.map((row) => [row.file_name, row.version])
  );

  const rows = types.map((type) => ({
    file_name: type,
    content: generated.get(type) as string,
    version: (versionByFile.get(type) ?? 0) + 1,
  }));

  let stored: ProjectDocument[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      stored = await repo.upsertMany(userId, projectId, rows);
      break;
    } catch (error) {
      if (isUniqueViolation(error)) {
        if (attempt === 0) continue;
        throw toApiError('CONFLICT');
      }
      throw mapDbError(error, 'write');
    }
  }

  const storedByFile = new Map(
    stored.map((document) => [document.file_name, document])
  );
  const documents = types.map((type) => storedByFile.get(type));
  if (documents.some((document) => !document)) {
    throw toApiError('INTERNAL_ERROR');
  }
  return { documents: documents as ProjectDocument[] };
}

export async function listDocuments(
  repo: DocumentsRepo,
  userId: string,
  projectId: string
): Promise<ListDocumentsResponse> {
  await assertOwned(repo, userId, projectId);
  try {
    return { documents: await repo.list(userId, projectId) };
  } catch (error) {
    throw mapDbError(error, 'read');
  }
}

export async function getDocument(
  repo: DocumentsRepo,
  userId: string,
  projectId: string,
  documentId: string
): Promise<GetDocumentResponse> {
  await assertOwned(repo, userId, projectId);
  let document: ProjectDocument | null;
  try {
    document = await repo.getById(userId, projectId, documentId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!document) throw toApiError('NOT_FOUND');
  return { document };
}

export async function updateDocument(
  repo: DocumentsRepo,
  userId: string,
  projectId: string,
  documentId: string,
  patch: UpdateDocumentRequest
): Promise<UpdateDocumentResponse> {
  await assertOwned(repo, userId, projectId);

  let existing: ProjectDocument | null;
  try {
    existing = await repo.getById(userId, projectId, documentId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!existing) throw toApiError('NOT_FOUND');

  const fileName = patch.file_name ?? existing.file_name;
  if (!validateFileName(fileName)) {
    throw validationError('body.file_name', 'Unsupported file name.');
  }

  if (patch.file_name && patch.file_name !== existing.file_name) {
    let conflict: ProjectDocument | null;
    try {
      conflict = await repo.getByFileName(
        userId,
        projectId,
        patch.file_name
      );
    } catch (error) {
      throw mapDbError(error, 'read');
    }
    if (conflict && conflict.id !== existing.id) throw toApiError('CONFLICT');
  }

  let updated: ProjectDocument | null;
  try {
    updated = await repo.update(userId, projectId, documentId, {
      content: patch.content ?? existing.content,
      file_name: fileName,
      version: existing.version + 1,
    });
  } catch (error) {
    throw mapDbError(error, 'write');
  }
  if (!updated) throw toApiError('NOT_FOUND');
  return { document: updated };
}

function sanitizeProjectName(name: string): string {
  const sanitized = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return sanitized || 'project';
}

function byFileName(a: ProjectDocument, b: ProjectDocument): number {
  return a.file_name < b.file_name ? -1 : a.file_name > b.file_name ? 1 : 0;
}

export async function exportDocuments(
  { repo, checkRateLimit, zipBuilder }: DocumentsServiceDeps,
  userId: string,
  projectId: string,
  fileNames?: string
): Promise<ExportDocumentsResponse> {
  let project;
  try {
    project = await repo.getProject(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }
  if (!project) throw toApiError('NOT_FOUND');

  let stored: ProjectDocument[];
  try {
    stored = await repo.listAll(userId, projectId);
  } catch (error) {
    throw mapDbError(error, 'read');
  }

  const allowed = stored
    .filter((document) => validateFileName(document.file_name))
    .sort(byFileName);
  if (allowed.length === 0) throw toApiError('NOT_FOUND');

  let selected: ProjectDocument[];
  if (fileNames === undefined) {
    selected = allowed;
  } else {
    const requested = [
      ...new Set(
        fileNames
          .split(',')
          .map((name) => name.trim())
          .filter((name) => name.length > 0)
      ),
    ];
    if (requested.length === 0) {
      throw validationError(
        'query.fileNames',
        'At least one file name is required.'
      );
    }

    const byName = new Map(
      allowed.map((document) => [document.file_name, document])
    );
    const unknown = requested.filter(
      (name) => !validateFileName(name) || !byName.has(name)
    );
    if (unknown.length > 0) {
      throw validationError(
        'query.fileNames',
        'One or more file names are not available.'
      );
    }
    selected = requested
      .map((name) => byName.get(name) as ProjectDocument)
      .sort(byFileName);
  }

  await checkRateLimit('documents_export');

  const zip = zipBuilder(
    selected.map((document) => ({
      name: document.file_name,
      content: document.content,
    }))
  );

  return {
    zip,
    fileName: `${sanitizeProjectName(project.name)}-documents.zip`,
  };
}

const ProjectIdSchema = z.string().uuid();
const DocumentIdSchema = z.string().uuid();

export interface DocumentsRouteContext {
  params: Promise<{ projectId: string; documentId?: string }>;
}

export interface DocumentsResolvedDeps {
  userId: string;
  repo: DocumentsRepo;
  checkRateLimit: (route: DocumentsRateLimitRoute) => Promise<void>;
  ciora: CioraClient;
  zipBuilder: ZipBuilder;
}

export interface DocumentsHandlerDeps {
  resolve: () => Promise<DocumentsResolvedDeps>;
}

const defaultDeps: DocumentsHandlerDeps = {
  resolve: async () => {
    const client = await createSupabaseServerClient();
    const { user } = await requireSessionUser(client);
    return {
      userId: user.id,
      repo: createSupabaseDocumentsRepo(client),
      checkRateLimit: (route) => checkAiRateLimit(client, route),
      ciora: createCioraClient({
        timeoutMs: AI_LIMITS.providerTimeoutMs.documents,
      }),
      zipBuilder: buildZip,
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

function invalidDocumentId(requestId: string): Response {
  return errorResponse(
    toApiError('VALIDATION_ERROR', {
      status: 400,
      details: [{ path: 'path.documentId', message: 'Invalid document id.' }],
    }),
    requestId
  );
}

async function projectIdFrom(
  context: DocumentsRouteContext
): Promise<string | null> {
  const { projectId } = await context.params;
  return ProjectIdSchema.safeParse(projectId).success ? projectId : null;
}

async function documentIdFrom(
  context: DocumentsRouteContext
): Promise<string | null> {
  const { documentId } = await context.params;
  return documentId && DocumentIdSchema.safeParse(documentId).success
    ? documentId
    : null;
}

function serviceDeps(deps: DocumentsResolvedDeps): DocumentsServiceDeps {
  return {
    repo: deps.repo,
    checkRateLimit: deps.checkRateLimit,
    ciora: deps.ciora,
    zipBuilder: deps.zipBuilder,
  };
}

export function createDocumentsHandlers(
  deps: DocumentsHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: DocumentsRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const resolved = await deps.resolve();
      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const result = await listDocuments(resolved.repo, resolved.userId, id);
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET };
}

export function createDocumentGenerateHandlers(
  deps: DocumentsHandlerDeps = defaultDeps
) {
  async function POST(
    request: Request,
    context: DocumentsRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const resolved = await deps.resolve();
      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = GenerateDocumentsRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await generateDocuments(
        serviceDeps(resolved),
        resolved.userId,
        id,
        parsed.data.types
      );
      return json(result, requestId, 201);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { POST };
}

export function createDocumentExportHandlers(
  deps: DocumentsHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: DocumentsRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const resolved = await deps.resolve();
      const id = await projectIdFrom(context);
      if (!id) return invalidProjectId(requestId);

      const raw = Object.fromEntries(new URL(request.url).searchParams);
      const parsed = ExportDocumentsQuerySchema.safeParse(raw);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await exportDocuments(
        serviceDeps(resolved),
        resolved.userId,
        id,
        parsed.data.fileNames
      );

      // Copy into a plain ArrayBuffer so the Response body type is unambiguous.
      const body = new Uint8Array(result.zip).buffer;
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${result.fileName}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Request-Id': requestId,
        },
      });
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET };
}

export function createDocumentHandlers(
  deps: DocumentsHandlerDeps = defaultDeps
) {
  async function GET(
    request: Request,
    context: DocumentsRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const resolved = await deps.resolve();
      const projectId = await projectIdFrom(context);
      if (!projectId) return invalidProjectId(requestId);
      const documentId = await documentIdFrom(context);
      if (!documentId) return invalidDocumentId(requestId);

      const result = await getDocument(
        resolved.repo,
        resolved.userId,
        projectId,
        documentId
      );
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  async function PATCH(
    request: Request,
    context: DocumentsRouteContext
  ): Promise<Response> {
    const requestId = generateRequestId();
    try {
      const resolved = await deps.resolve();
      const projectId = await projectIdFrom(context);
      if (!projectId) return invalidProjectId(requestId);
      const documentId = await documentIdFrom(context);
      if (!documentId) return invalidDocumentId(requestId);

      const typeError = requireJsonContentType(request);
      if (typeError) return errorResponse(typeError, requestId);

      const body = await readJsonBody(request);
      if (!body.ok) return errorResponse(body.error, requestId);

      const parsed = UpdateDocumentRequestSchema.safeParse(body.data);
      if (!parsed.success) {
        return errorResponse(
          toApiError('VALIDATION_ERROR', {
            details: toZodFieldDetails(parsed.error.issues),
          }),
          requestId
        );
      }

      const result = await updateDocument(
        resolved.repo,
        resolved.userId,
        projectId,
        documentId,
        parsed.data
      );
      return json(result, requestId, 200);
    } catch (error) {
      return errorResponse(asApiError(error), requestId);
    }
  }

  return { GET, PATCH };
}
