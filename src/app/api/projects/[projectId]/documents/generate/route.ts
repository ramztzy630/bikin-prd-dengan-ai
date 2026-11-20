import { createDocumentGenerateHandlers } from '../../../../../../lib/server/documents.ts';

const handlers = createDocumentGenerateHandlers();

export const maxDuration = 90;

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.POST(request, context);
}
