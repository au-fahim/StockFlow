import Link from 'next/link';
import { Check, Clock } from 'lucide-react';

export interface PlacedSummary {
  id: string;
  orderNumber: string;
  branchName: string;
  pickup: boolean;
  /** CASH is paid later, UNPAID still needs an online payment, and LEAVING is on its way to the payment page. */
  payment: 'CASH' | 'UNPAID' | 'LEAVING';
}

export default function OrderPlaced({ id, orderNumber, branchName, pickup, payment }: PlacedSummary) {
  if (payment === 'LEAVING') return <main role="status" className="container mx-auto max-w-xl px-4 py-24 text-center text-muted">Opening the payment page…</main>;
  const unpaid = payment === 'UNPAID';
  const Icon = unpaid ? Clock : Check;
  return (
    <main className="container mx-auto max-w-xl px-4 py-16 sm:py-24">
      <div className="rounded-2xl border border-line bg-card px-5 py-10 text-center sm:px-10">
        <span className={`mx-auto grid size-16 place-items-center rounded-full ${unpaid ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}><Icon size={28} strokeWidth={2.2} aria-hidden="true" /></span>
        <h1 className="mt-6 font-display text-4xl">Order placed</h1>
        <p className="mt-4 text-muted">Order number <strong className="text-ink">{orderNumber}</strong></p>
        <p className="mt-2 text-sm text-muted">{unpaid ? 'This order is not paid yet. Open it to pay within about 30 minutes, or it will close.' : <>The branch will confirm your order. You pay {pickup ? `when you pick it up at ${branchName}` : 'on delivery'}.</>}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href={`/dashboard/user/orders/${id}`} className="btn btn-primary">{unpaid ? 'Pay for this order' : 'View this order'}</Link>
          <Link href="/shop" className="btn btn-outline">Continue shopping</Link>
        </div>
      </div>
    </main>
  );
}
