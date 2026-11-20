import { createWorkflowFromPlanHandlers } from '../../../../../../lib/server/workflow.ts';

const handlers = createWorkflowFromPlanHandlers();

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.POST(request, context);
}
