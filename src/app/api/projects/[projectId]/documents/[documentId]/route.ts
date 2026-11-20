import { createDocumentHandlers } from '../../../../../../lib/server/documents.ts';

const handlers = createDocumentHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string; documentId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string; documentId: string }> }
): Promise<Response> {
  return handlers.PATCH(request, context);
}
