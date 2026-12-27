import { applyNotification } from '@/lib/billing';

/** Set this address as the Payment Notification URL in the Midtrans dashboard. */
export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) return new Response(null, { status: 400 });
  const accepted = await applyNotification(body as Record<string, unknown>);
  return new Response(null, { status: accepted ? 200 : 403 });
}
