import { createProjectsHandlers } from '../../../lib/server/projects-handlers.ts';

const handlers = createProjectsHandlers();

export async function GET(request: Request): Promise<Response> {
  return handlers.GET(request);
}

export async function POST(request: Request): Promise<Response> {
  return handlers.POST(request);
}
