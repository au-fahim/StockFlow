import type { Payment, PaymentStatus, Prisma } from '../../../generated/prisma/client';

/** An order's payment status always comes from its payment rows. It is never stored. */
export function paymentStatusOf(order: {
  grandTotal: Prisma.Decimal;
  payments: Pick<Payment, 'status'>[];
}): PaymentStatus {
  if (order.grandTotal.isZero()) return 'PAID';
  const has = (status: PaymentStatus) => order.payments.some((p) => p.status === status);
  const byPriority = ['REFUND_PENDING', 'PAID', 'REFUNDED', 'PENDING', 'FAILED'] as const;
  return byPriority.find(has) ?? 'PENDING';
}

/** Money was received but the order will not be fulfilled: an Admin now has to refund it. */
export async function openRefund(tx: Prisma.TransactionClient, payment: Payment, reason: string) {
  const moved = await tx.payment.updateMany({
    where: { id: payment.id, status: 'PAID' },
    data: { status: 'REFUND_PENDING' },
  });
  if (!moved.count) return;
  await tx.refund.create({
    data: {
      businessId: payment.businessId,
      orderId: payment.orderId,
      paymentId: payment.id,
      amount: payment.amount,
      reason,
    },
  });
}
