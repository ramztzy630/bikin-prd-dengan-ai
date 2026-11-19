import { createProjectHandlers } from '../../../../lib/server/projects-handlers.ts';

const handlers = createProjectHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.PATCH(request, context);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.DELETE(request, context);
}
