import { createDocumentExportHandlers } from '../../../../../../lib/server/documents.ts';

const handlers = createDocumentExportHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}
