'use client';

import { useParams } from 'next/navigation';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { dateTime, label, Message, money, Notice, PageHeader, primaryClass } from '@/components/portal/ui';
import { useRemote } from '@/hook/useRemote';
import type { BusinessOrder } from '@/libs/api';

export default function ReceiptPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { business, branches } = usePortalAccess();
  const { data, error, loading } = useRemote<BusinessOrder>(business && `/businesses/${business.id}/pos/orders/${orderId}/receipt`);
  const branch = branches.find((item) => item.id === data?.branchId);
  const totals: [string, string][] = data ? [['Subtotal', data.subtotal], ['Discount', data.discountTotal], ['Total', data.grandTotal]] : [];
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="print:hidden">
        <PageHeader eyebrow="Point of sale" title="Receipt" back={{ href: '/portal/pos', label: 'Back to point of sale' }}>
          <button type="button" className={primaryClass} disabled={!data} onClick={() => window.print()}>Print</button>
        </PageHeader>
        <Notice error={error} />
        {loading && <Message>Loading receipt…</Message>}
      </div>
      {data && (
        <article className="receipt rounded-2xl border bg-white p-6 text-sm">
          <header className="border-b border-dashed pb-4 text-center">
            <h2 className="text-lg font-semibold">{business?.name}</h2>
            <p>{branch?.name}</p>
            {branch?.address && <p className="text-xs">{branch.address}</p>}
            {branch?.phone && <p className="text-xs">{branch.phone}</p>}
            <p className="mt-3 font-semibold">{data.orderNumber}</p>
            <p className="text-xs">{dateTime(data.placedAt)}</p>
          </header>
          <ul className="space-y-2 border-b border-dashed py-4">
            {data.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span>{item.productNameSnapshot}{item.variantSnapshot?.variantName ? ` · ${item.variantSnapshot.variantName}` : ''}<span className="block text-xs">{item.quantity} × {money(item.unitPrice)}</span></span>
                <span className="whitespace-nowrap">{money(Number(item.unitPrice) * item.quantity - Number(item.discount))}</span>
              </li>
            ))}
          </ul>
          <dl className="py-4">
            {totals.map(([term, value]) => <div key={term} className={`flex justify-between ${term === 'Total' ? 'mt-1 text-base font-semibold' : ''}`}><dt>{term}</dt><dd>{money(value)}</dd></div>)}
            {data.payments.map((payment) => <div key={payment.id} className="mt-1 flex justify-between text-xs"><dt>{label(payment.method)} · {label(payment.status)}</dt><dd>{money(payment.amount)}</dd></div>)}
          </dl>
          <p className="border-t border-dashed pt-4 text-center text-xs">Thank you for shopping with us.</p>
        </article>
      )}
    </div>
  );
}
