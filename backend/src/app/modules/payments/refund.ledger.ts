import { Prisma } from '../../../generated/prisma/client';

type Tx = Prisma.TransactionClient;
const CLOSED = ['REJECTED', 'FAILED'];

/** Opens a refund for whatever is left of a payment. Lock the order first. */
export const openRefund = async (tx: Tx, paymentId: string, reason: string) => {
  await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
  const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { refunds: true } });
  const left = payment.refunds
    .filter((refund) => !CLOSED.includes(refund.status))
    .reduce((sum, refund) => sum.minus(refund.amount), new Prisma.Decimal(payment.amount));
  if (left.lte(0)) return;
  await tx.refund.create({ data: { businessId: payment.businessId, orderId: payment.orderId, paymentId, amount: left, reason } });
  await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUND_PENDING' } });
};

/** True while the shop still holds money of this payment that is not being refunded. */
export const holdsMoney = (payment: { status: string; amount: Prisma.Decimal; refunds: { status: string; amount: Prisma.Decimal }[] }) =>
  ['PAID', 'REFUND_PENDING'].includes(payment.status) &&
  payment.refunds.filter((refund) => !CLOSED.includes(refund.status)).reduce((left, refund) => left.minus(refund.amount), new Prisma.Decimal(payment.amount)).gt(0);

/** Sets the payment status that follows from its refunds. */
export const syncRefundedPayment = async (tx: Tx, paymentId: string) => {
  const { amount, refunds } = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { amount: true, refunds: { select: { status: true, amount: true } } } });
  const completed = refunds.filter((item) => item.status === 'COMPLETED').reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
  const open = refunds.some((item) => ['PENDING', 'APPROVED', 'PROCESSING'].includes(item.status));
  await tx.payment.update({ where: { id: paymentId }, data: { status: completed.gte(amount) ? 'REFUNDED' : open ? 'REFUND_PENDING' : 'PAID' } });
};
