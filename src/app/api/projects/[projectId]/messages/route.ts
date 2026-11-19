import { createMessagesHandlers } from '../../../../../lib/server/messages.ts';

const handlers = createMessagesHandlers();

export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.GET(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
): Promise<Response> {
  return handlers.POST(request, context);
}
