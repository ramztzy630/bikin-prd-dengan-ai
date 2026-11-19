import { z } from 'zod';
import {
  DOCUMENT_TYPES,
  NODE_KEY_PATTERN,
  NODE_TYPES,
} from '../schemas.ts';
import type { PlanContent } from '../../types/api.ts';

const nodeKey = z.string().regex(NODE_KEY_PATTERN);

export const PlanContentSchema = z.strictObject({
  title: z.string(),
  summary: z.string(),
  goals: z.array(z.string()),
  non_goals: z.array(z.string()),
  target_users: z.array(z.string()),
  features: z.array(
    z.strictObject({
      key: nodeKey,
      title: z.string(),
      description: z.string(),
      priority: z.enum(['must', 'should', 'could']),
    })
  ),
  phases: z.array(
    z.strictObject({
      key: nodeKey,
      name: z.string(),
      description: z.string(),
      tasks: z.array(
        z.strictObject({
          key: nodeKey,
          title: z.string(),
          description: z.string(),
          type: z.enum(NODE_TYPES),
        })
      ),
    })
  ),
  open_questions: z.array(z.string()),
}) satisfies z.ZodType<PlanContent>;

export const PlanOutputSchema = z.strictObject({
  content: PlanContentSchema,
  assumptions: z.array(z.string().max(2_000)).max(50),
});

export type PlanOutput = z.infer<typeof PlanOutputSchema>;

export const AiDocumentSchema = z.strictObject({
  file_name: z.enum(DOCUMENT_TYPES),
  content: z.string().max(200_000),
});

// Internal model-output format, not part of API_CONTRACT. Only the server reads it.
// Change freely while prompts are finalized, but keep file_name validation aligned with DocumentType.
export const DocumentsOutputSchema = z.strictObject({
  documents: z.array(AiDocumentSchema).min(1),
});

export type DocumentsOutput = z.infer<typeof DocumentsOutputSchema>;
