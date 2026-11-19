import { createPlansHandlers } from '../../../../../lib/server/plans.ts';

const handlers = createPlansHandlers();

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}
