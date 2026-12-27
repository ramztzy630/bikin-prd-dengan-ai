import { z } from 'zod';
import { TASK_STATUSES } from '../tasks.ts';
import { LIMITS } from '../validation/projectInput.ts';
import type {
  DocumentType,
  NodeType,
  ProjectStatus,
} from '../types/api.ts';

export const NODE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const MAX_JSON_OBJECT_BYTES = 8 * 1024;

export const PROJECT_STATUSES = [
  'draft',
  'active',
  'archived',
  'completed',
] as const satisfies readonly ProjectStatus[];

export const NODE_TYPES = [
  'idea',
  'decision',
  'task',
  'document',
  'milestone',
] as const satisfies readonly NodeType[];

export const DOCUMENT_TYPES = [
  'PRD.md',
  'BRIEF.md',
  'AGENTS.md',
  'ARCHITECTURE.md',
  'DATA_MODEL.md',
  'SECURITY.md',
  'IMPLEMENTATION_PLAN.md',
  '.env.example',
  '.gitignore',
] as const satisfies readonly DocumentType[];

const coordinate = z.number().min(-1_000_000).max(1_000_000);

const positionSchema = z.strictObject({
  x: coordinate,
  y: coordinate,
});

const viewportSchema = z.strictObject({
  x: coordinate,
  y: coordinate,
  zoom: z.number().min(0.1).max(4),
});

const trimmedName = z.string().trim().min(LIMITS.projectNameMin).max(LIMITS.projectNameMax);
const nodeKey = z.string().regex(NODE_KEY_PATTERN);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonByteSize(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

const jsonObject = z.custom<Record<string, unknown>>(
  (value) => isPlainObject(value) && jsonByteSize(value) <= MAX_JSON_OBJECT_BYTES,
  { message: 'Must be a JSON object of at most 8 KiB.' }
);

const atLeastOneField = (value: object) => Object.keys(value).length > 0;
const atLeastOneFieldMessage = { message: 'At least one field is required.' };

export const CreateProjectRequestSchema = z.strictObject({
  name: z.string().trim().min(LIMITS.projectNameMin).max(LIMITS.projectNameMax),
  idea: z.string().max(LIMITS.ideaMax).nullable().optional(),
  description: z.string().max(LIMITS.descriptionMax).nullable().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
});

export const ListProjectsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const UpdateProjectRequestSchema = z
  .strictObject({
    name: trimmedName.optional(),
    idea: z.string().max(LIMITS.ideaMax).nullable().optional(),
    description: z.string().max(LIMITS.descriptionMax).nullable().optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
    workflow_viewport: viewportSchema.nullable().optional(),
  })
  .refine(atLeastOneField, atLeastOneFieldMessage);

export const GeneratePlanRequestSchema = z.strictObject({
  instructions: z.string().trim().min(1).max(4_000).optional(),
});

export const WorkflowNodeInputSchema = z.strictObject({
  node_key: nodeKey,
  node_type: z.enum(NODE_TYPES),
  title: z.string().min(1).max(200),
  description: z.string().max(LIMITS.descriptionMax).nullable().optional(),
  phase: z.string().max(64).nullable().optional(),
  position: positionSchema,
  data: jsonObject.default({}),
});

export const WorkflowEdgeInputSchema = z
  .strictObject({
    edge_key: nodeKey,
    source_node_key: nodeKey,
    target_node_key: nodeKey,
    data: jsonObject.default({}),
  })
  // Endpoint presence is checked in the service: an edge may reference a node
  // that is not yet in this payload; only the full-replacement save enforces it.
  .refine((edge) => edge.source_node_key !== edge.target_node_key, {
    message: 'Edge endpoints must differ.',
  });

export const SaveWorkflowRequestSchema = z.strictObject({
  nodes: z.array(WorkflowNodeInputSchema).max(500),
  edges: z.array(WorkflowEdgeInputSchema).max(1_500),
});

export const WorkflowFromPlanRequestSchema = z.strictObject({
  version: z.number().int().positive(),
});

export const UpdateTaskStatusRequestSchema = z.strictObject({
  status: z.enum(TASK_STATUSES),
});

const documentTypes = z
  .array(z.enum(DOCUMENT_TYPES))
  .min(1)
  .max(9)
  .refine((types) => new Set(types).size === types.length, {
    message: 'Document types must be unique.',
  });

export const GenerateDocumentsRequestSchema = z.strictObject({
  types: documentTypes.optional().default([...DOCUMENT_TYPES]),
});

export const UpdateDocumentRequestSchema = z
  .strictObject({
    content: z.string().max(200_000).optional(),
    file_name: z.enum(DOCUMENT_TYPES).optional(),
  })
  .refine(atLeastOneField, atLeastOneFieldMessage);

export const ExportDocumentsQuerySchema = z.object({
  fileNames: z.string().optional(),
});

const ISSUE_MESSAGES: Record<string, string> = {
  invalid_type: 'Invalid type.',
  invalid_value: 'Invalid value.',
  invalid_format: 'Invalid format.',
  too_big: 'Value is too long or too large.',
  too_small: 'Value is too short or too small.',
  unrecognized_keys: 'Unknown field is not allowed.',
  invalid_union: 'Invalid value.',
  custom: 'Invalid value.',
  not_multiple_of: 'Invalid value.',
};

export interface ZodFieldDetail {
  path: string;
  message: string;
}

export function toZodFieldDetails(
  issues: readonly z.ZodIssue[]
): ZodFieldDetail[] {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    message: ISSUE_MESSAGES[issue.code] ?? 'Invalid value.',
  }));
}
