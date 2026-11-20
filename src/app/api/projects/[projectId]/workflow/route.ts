import { createWorkflowHandlers } from '../../../../../lib/server/workflow.ts';

const handlers = createWorkflowHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.PUT(request, context);
}
