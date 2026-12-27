import { createTaskStatusHandlers } from '../../../../../../../lib/server/workflow.ts';

const handlers = createTaskStatusHandlers();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string; nodeKey: string }> }
): Promise<Response> {
  return handlers.PATCH(request, context);
}
