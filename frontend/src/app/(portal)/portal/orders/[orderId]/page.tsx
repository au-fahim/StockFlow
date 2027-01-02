'use client';

import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ReceiptDialog } from '@/components/portal/Receipt';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, Badge, Card, DataTable, dateTime, Details, Field, inputClass, label, Modal, money, Notice, PageHeader, primaryClass, text, Timeline } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, orderCustomer, type BusinessOrder, type OrderPayments, type Payment } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import { Loading } from '@/components/ui/States';

const CLOSED = ['CANCELLED', 'REJECTED', 'EXPIRED', 'DELIVERY_FAILED'];
const refundable = (payment: Payment) => Math.round((Number(payment.amount) - payment.refunds.filter((refund) => !['REJECTED', 'FAILED'].includes(refund.status)).reduce((sum, refund) => sum + Number(refund.amount), 0)) * 100) / 100;

export default function OrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { business, branches, membership } = usePortalAccess();
  const order = useRemote<BusinessOrder>(business && `/businesses/${business.id}/orders/${orderId}`);
  const payments = useRemote<OrderPayments>(business && `/orders/${orderId}/payments`);
  const { submit, busy } = useSubmit();
  const [dialog, setDialog] = useState<{ kind: 'reconcile' | 'refund'; payment: Payment } | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const isAdmin = membership?.role === 'ADMIN';
  const data = order.data;

  const run = async (action: () => Promise<unknown>, success: string) => {
    const done = await submit(action, success);
    if (done) {
      order.reload();
      payments.reload();
      setDialog(null);
    }
  };
  const submitDialog = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dialog) return;
    const form = new FormData(event.currentTarget);
    const reason = text(form, 'reason');
    if (dialog.kind === 'refund') void run(() => api('/refunds', 'POST', { paymentId: dialog.payment.id, amount: Number(form.get('amount')), reason }), 'Refund requested. Approve it from the Returns page.');
    else void run(() => api(`/payments/${dialog.payment.id}/reconcile`, 'POST', { status: text(form, 'status'), reason }), 'Payment reconciled.');
  };
  const paymentActions = (payment: Payment) => {
    const offline = payment.method !== 'ONLINE' && payment.status === 'PENDING' && data !== null && !CLOSED.includes(data.orderStatus);
    const canRefund = isAdmin && ['PAID', 'REFUND_PENDING'].includes(payment.status) && refundable(payment) > 0;
    if (!offline && !canRefund) return '—';
    const confirmed = async (path: string, question: string, success: string) => { if (await confirmAction(question)) void run(() => api(`/payments/${payment.id}/${path}`, 'POST'), success); };
    return (
      <div className="flex flex-wrap gap-1.5">
        {offline && <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmed('record-cash', `Record ${money(payment.amount)} as cash you received?`, 'Cash payment recorded.')}>Record cash</button>}
        {offline && payment.method !== 'CASH' && <button type="button" className={actionClass} disabled={busy} onClick={() => void confirmed('verify-offline', `Confirm that ${money(payment.amount)} was received?`, 'Payment verified.')}>Verify payment</button>}
        {offline && isAdmin && <button type="button" className={actionClass} onClick={() => setDialog({ kind: 'reconcile', payment })}>Reconcile</button>}
        {canRefund && <button type="button" className={actionClass} onClick={() => setDialog({ kind: 'refund', payment })}>Refund</button>}
      </div>
    );
  };

  const address = Object.entries(data?.fulfillmentDetails ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1]) && !/(^id|Id|^recipientName|^phone)$/.test(entry[0]));
  const customer = data && orderCustomer(data);
  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Order" title={data?.orderNumber ?? 'Order'} back={{ href: '/portal/orders', label: 'Back to orders' }}>
        {data && <Badge value={data.orderStatus} />}
        {data?.orderStatus === 'COMPLETED' && <button type="button" className={actionClass} onClick={() => setShowReceipt(true)}>Open receipt</button>}
      </PageHeader>
      <Notice error={order.error} />
      {order.loading && <Loading label="Loading order…" />}
      {data && (
        <>
          <Card title="Summary">
            <Details items={[['Branch', branches.find((branch) => branch.id === data.branchId)?.name ?? '—'], ['Channel', data.source === 'POS' ? 'Point of sale' : 'Online'], ['Fulfillment', label(data.fulfillmentType)], ['Placed', dateTime(data.placedAt)], ['Customer', customer?.name ?? '—'], ['Mobile', customer?.phone ?? '—'], ...address.map(([name, value]): [string, string] => [label(name.replace(/([A-Z0-9])/g, ' $1')), value])]} />
          </Card>
          <Card title="Items">
            <DataTable
              columns={['Product', 'SKU', 'Unit price', 'Quantity', 'Discount', 'Total']}
              empty="No items."
              rows={data.items.map((item) => ({ key: item.id, cells: [`${item.productNameSnapshot}${item.variantSnapshot?.variantName ? ` · ${item.variantSnapshot.variantName}` : ''}`, item.skuSnapshot, money(item.unitPrice), item.quantity, money(item.discount), money(Number(item.unitPrice) * item.quantity - Number(item.discount))] }))}
            />
            <div className="border-t"><Details items={[['Subtotal', money(data.subtotal)], ['Discount', money(data.discountTotal)], ['Delivery', money(data.deliveryCharge)], ['Total', <strong key="total">{money(data.grandTotal)}</strong>]]} /></div>
          </Card>
          <Card title="Payments" description={payments.data ? `Overall: ${label(payments.data.paymentStatus)}` : undefined}>
            <DataTable
              columns={['Method', 'Amount', 'Status', 'Paid at', 'Refunds', 'Actions']}
              loading={payments.loading}
              error={payments.error}
              empty="No payment recorded."
              rows={(payments.data?.items ?? []).map((payment) => ({ key: payment.id, cells: [`${label(payment.method)}${payment.provider ? ` · ${payment.provider === 'stripe' ? 'Stripe' : 'SSLCOMMERZ'}` : ''}`, money(payment.amount), <Badge key="status" value={payment.status} />, dateTime(payment.paidAt), payment.refunds.length ? payment.refunds.map((refund) => `${money(refund.amount)} (${label(refund.status)})`).join(', ') : '—', paymentActions(payment)] }))}
            />
          </Card>
          <Card title="Status history"><Timeline items={data.statusHistory.map((item) => ({ id: item.id, title: label(item.toStatus), note: item.reason, at: item.createdAt }))} /></Card>
        </>
      )}
      {showReceipt && data && <ReceiptDialog orderId={data.id} orderNumber={data.orderNumber} onClose={() => setShowReceipt(false)} />}
      {dialog && (
        <Modal title={dialog.kind === 'refund' ? 'Request a refund' : 'Reconcile payment'} description={`${label(dialog.payment.method)} payment of ${money(dialog.payment.amount)}`} onClose={() => setDialog(null)}>
          <form onSubmit={submitDialog} className="space-y-4">
            {dialog.kind === 'refund'
              ? <Field label="Amount"><input name="amount" type="number" required min={0.01} max={refundable(dialog.payment)} step="0.01" defaultValue={refundable(dialog.payment).toFixed(2)} className={inputClass} /></Field>
              : <Field label="Result"><select name="status" className={inputClass}><option value="PAID">Paid</option><option value="FAILED">Failed</option></select></Field>}
            <Field label="Reason"><textarea name="reason" required minLength={3} maxLength={300} rows={3} className={inputClass} /></Field>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
