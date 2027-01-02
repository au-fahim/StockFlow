'use client';

import { useState } from 'react';
import ReconcileForm from '@/components/forms/ReconcileForm';
import RefundRequestForm from '@/components/forms/RefundRequestForm';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { actionClass, label, Modal, money } from '@/components/portal/ui';
import { useRecordCash, useVerifyPayment } from '@/hook/business-order.hook';
import { confirmAction } from '@/libs/confirm';
import type { OrderStatus } from '@/types/order.type';
import type { Payment } from '@/types/payment.type';
import { refundable } from '@/utils/order';

const closed: OrderStatus[] = ['CANCELLED', 'REJECTED', 'EXPIRED', 'DELIVERY_FAILED'];

/** What the person may do with one payment of an order. Only Admins settle differences and ask for refunds. */
export default function PaymentActions({ payment, orderStatus }: { payment: Payment; orderStatus: OrderStatus }) {
  const { membership } = usePortalAccess();
  const [dialog, setDialog] = useState<'reconcile' | 'refund' | null>(null);
  const cash = useRecordCash(payment.id);
  const verify = useVerifyPayment(payment.id);
  const busy = cash.isPending || verify.isPending;
  const isAdmin = membership?.role === 'ADMIN';
  const offline = payment.method !== 'ONLINE' && payment.status === 'PENDING' && !closed.includes(orderStatus);
  const canRefund = isAdmin && ['PAID', 'REFUND_PENDING'].includes(payment.status) && refundable(payment) > 0;
  const amount = money(payment.amount);
  const about = `${label(payment.method)} payment of ${amount}`;
  const close = () => setDialog(null);

  const recordCash = async () => {
    if (await confirmAction(`Record ${amount} as cash you received?`)) cash.mutate();
  };
  const verifyPayment = async () => {
    if (await confirmAction(`Confirm that ${amount} was received?`)) verify.mutate();
  };

  return (
    <>
      {offline || canRefund ? (
        <div className="flex flex-wrap gap-1.5">
          {offline && <button type="button" className={actionClass} disabled={busy} onClick={() => void recordCash()}>Record cash</button>}
          {offline && payment.method !== 'CASH' && <button type="button" className={actionClass} disabled={busy} onClick={() => void verifyPayment()}>Verify payment</button>}
          {offline && isAdmin && <button type="button" className={actionClass} disabled={busy} onClick={() => setDialog('reconcile')}>Reconcile</button>}
          {canRefund && <button type="button" className={actionClass} onClick={() => setDialog('refund')}>Refund</button>}
        </div>
      ) : '—'}
      {dialog === 'refund' && <Modal title="Request a refund" description={about} onClose={close}><RefundRequestForm payment={payment} onClose={close} /></Modal>}
      {dialog === 'reconcile' && <Modal title="Reconcile payment" description={about} onClose={close}><ReconcileForm paymentId={payment.id} onClose={close} /></Modal>}
    </>
  );
}
