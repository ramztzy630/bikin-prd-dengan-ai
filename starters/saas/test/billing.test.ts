import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

process.env.DATA_DIR = 'memory://';
process.env.MIDTRANS_SERVER_KEY = 'kunci-uji';
const { register, userFromToken } = await import('../lib/auth.ts');
const { applyNotification, FREE_NOTES, getPlan, startCheckout } = await import('../lib/billing.ts');
const { addNote } = await import('../lib/notes.ts');

function notification(orderId: string, amount = '49000.00', status = 'settlement') {
  return {
    order_id: orderId,
    status_code: '200',
    gross_amount: amount,
    transaction_status: status,
    signature_key: createHash('sha512').update(`${orderId}200${amount}kunci-uji`).digest('hex'),
  };
}

test('paket gratis dibatasi dan Pro aktif setelah dibayar', async () => {
  const user = (await userFromToken(await register('ani@contoh.id', 'rahasia-ani')))!;
  for (let i = 0; i < FREE_NOTES; i += 1) await addNote(user.id, `catatan ${i}`);
  await assert.rejects(addNote(user.id, 'lebih'), /Paket Gratis/);

  let orderId = '';
  const url = await startCheckout(user, async (_, init) => {
    orderId = JSON.parse(String(init?.body)).transaction_details.order_id;
    return Response.json({ redirect_url: 'https://bayar.contoh' });
  });
  assert.equal(url, 'https://bayar.contoh');

  assert.equal(await applyNotification({ ...notification(orderId), signature_key: 'ff' }), false);
  await applyNotification(notification(orderId, '1.00'));
  await applyNotification(notification(orderId, '49000.00', 'pending'));
  assert.equal((await getPlan(user.id)).pro, false);

  assert.equal(await applyNotification(notification(orderId)), true);
  const first = await getPlan(user.id);
  assert.equal(first.pro, true);
  await addNote(user.id, 'lebih');

  await applyNotification(notification(orderId));
  assert.deepEqual(await getPlan(user.id), first);
});
