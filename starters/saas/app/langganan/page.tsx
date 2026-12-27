import { FREE_NOTES, getPlan, paymentsEnabled, PRO_DAYS, PRO_PRICE } from '@/lib/billing';
import { requireUser } from '@/lib/session';
import { ActionForm } from '../ActionForm';
import { checkoutAction } from '../actions';

const price = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(PRO_PRICE);

export default async function BillingPage() {
  const user = await requireUser();
  const { pro, activeUntil } = await getPlan(user.id);
  return (
    <main>
      <a href="/" className="inline-block py-2 text-sm underline underline-offset-4">
        Kembali
      </a>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Langganan</h1>
      <dl className="divide-y divide-stone-200 border-y border-stone-200">
        <div className="flex justify-between gap-4 py-4">
          <dt className="font-medium">Gratis</dt>
          <dd>{FREE_NOTES} catatan</dd>
        </div>
        <div className="flex justify-between gap-4 py-4">
          <dt className="font-medium">Pro</dt>
          <dd className="text-right">
            Catatan tanpa batas
            <br />
            {price} per {PRO_DAYS} hari
          </dd>
        </div>
      </dl>
      {activeUntil && (
        <p className="mt-6">
          Pro aktif sampai {new Date(activeUntil).toLocaleDateString('id-ID', { dateStyle: 'long' })}
        </p>
      )}
      <div className="mt-6">
        {paymentsEnabled() ? (
          <ActionForm action={checkoutAction}>
            <button className="w-full rounded-lg bg-stone-900 px-4 py-3 font-medium text-white disabled:opacity-60">
              {pro ? 'Perpanjang' : 'Bayar'}
            </button>
          </ActionForm>
        ) : (
          <p className="text-stone-600">
            Pembayaran belum aktif. Isi MIDTRANS_SERVER_KEY untuk mengaktifkannya.
          </p>
        )}
      </div>
    </main>
  );
}
