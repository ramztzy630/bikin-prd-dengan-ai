import { createPlanGenerateHandlers } from '../../../../../../lib/server/plans.ts';

const handlers = createPlanGenerateHandlers();

export const maxDuration = 90;

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.POST(request, context);
}
