import { createPlanVersionHandlers } from '../../../../../../lib/server/plans.ts';

const handlers = createPlanVersionHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string; version: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}
