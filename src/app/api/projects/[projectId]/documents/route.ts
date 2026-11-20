import { createDocumentsHandlers } from '../../../../../lib/server/documents.ts';

const handlers = createDocumentsHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}
