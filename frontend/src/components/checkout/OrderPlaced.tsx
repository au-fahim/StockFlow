import Link from 'next/link';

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
  return (
    <main className="container mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-4xl">Order placed</h1>
      <p className="mt-4 text-muted">Order number <strong className="text-ink">{orderNumber}</strong></p>
      <p className="mt-2 text-sm text-muted">{unpaid ? 'This order is not paid yet. Open it to pay within about 30 minutes, or it will close.' : <>The branch will confirm your order. You pay {pickup ? `when you pick it up at ${branchName}` : 'on delivery'}.</>}</p>
      <Link href={`/dashboard/user/orders/${id}`} className="btn btn-primary mt-8">{unpaid ? 'Pay for this order' : 'View this order'}</Link>
    </main>
  );
}
