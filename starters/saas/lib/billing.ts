import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { UserError, type User } from './auth.ts';
import { query } from './db.ts';

export const FREE_NOTES = 5;
export const PRO_PRICE = 49_000;
export const PRO_DAYS = 30;

export interface PlanStatus {
  pro: boolean;
  activeUntil: Date | null;
}

export async function getPlan(userId: string): Promise<PlanStatus> {
  const [row] = await query<{ active_until: Date }>(
    'select active_until from subscriptions where user_id = $1 and active_until > now()',
    [userId]
  );
  return { pro: Boolean(row), activeUntil: row?.active_until ?? null };
}

export const paymentsEnabled = () => Boolean(process.env.MIDTRANS_SERVER_KEY);

/** Creates an order and returns the Midtrans payment page. */
export async function startCheckout(user: User, send: typeof fetch = fetch): Promise<string> {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new UserError('Pembayaran belum diaktifkan.');
  const id = `pro-${randomUUID()}`;
  await query('insert into orders (id, user_id, amount) values ($1, $2, $3)', [id, user.id, PRO_PRICE]);

  const host =
    process.env.MIDTRANS_PRODUCTION === 'true'
      ? 'https://app.midtrans.com'
      : 'https://app.sandbox.midtrans.com';
  const response = await send(`${host}/snap/v1/transactions`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}`,
    },
    body: JSON.stringify({
      transaction_details: { order_id: id, gross_amount: PRO_PRICE },
      customer_details: { email: user.email },
      ...(process.env.APP_URL && { callbacks: { finish: `${process.env.APP_URL}/langganan` } }),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Midtrans menolak pesanan (${response.status}).`);
  return ((await response.json()) as { redirect_url: string }).redirect_url;
}

function signatureMatches(body: Record<string, unknown>, key: string): boolean {
  const expected = createHash('sha512')
    .update(`${body.order_id}${body.status_code}${body.gross_amount}${key}`)
    .digest();
  const given = Buffer.from(String(body.signature_key ?? ''), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Handles a payment notification. Returns false when it is not genuine. */
export async function applyNotification(body: Record<string, unknown>): Promise<boolean> {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key || !signatureMatches(body, key)) return false;

  const settled =
    body.transaction_status === 'settlement' ||
    (body.transaction_status === 'capture' && body.fraud_status === 'accept');
  if (!settled) return true;

  // One statement, so a repeated notification never adds a second month.
  await query(
    `with paid as (
       update orders set status = 'paid'
       where id = $1 and amount = $2 and status <> 'paid'
       returning user_id
     )
     insert into subscriptions (user_id, active_until)
     select user_id, now() + make_interval(days => $3) from paid
     on conflict (user_id) do update
     set active_until = greatest(subscriptions.active_until, now()) + make_interval(days => $3)`,
    [body.order_id, Math.round(Number(body.gross_amount)), PRO_DAYS]
  );
  return true;
}
