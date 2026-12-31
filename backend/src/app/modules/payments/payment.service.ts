import httpStatus from 'http-status';
import type { PaymentStatus } from '../../../generated/prisma/client.js';
import type { IAuthUser } from '../../middlewares/auth';
import { requireMember } from '../../middlewares/auth';
import { announceOrder } from '../../lib/orderEvents';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';

const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Payment not found');
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);
const CLOSED_ORDER_STATUSES = ['CANCELLED', 'REJECTED', 'EXPIRED', 'DELIVERY_FAILED'];

const paymentInclude = { order: { include: { items: true, branch: { select: { id: true, name: true, code: true } }, customer: { select: { id: true, userId: true, name: true } } } }, refunds: { orderBy: { createdAt: 'asc' as const } }, events: { orderBy: { receivedAt: 'asc' as const } } };

const assertReadAccess = (auth: IAuthUser, payment: { businessId: string; order: { branchId: string; customer: { userId: string } | null } }) => {
  if (payment.order.customer?.userId === auth.userId) return;
  requireMember(auth, ['ADMIN', 'MANAGER', 'STAFF'], payment.businessId, payment.order.branchId);
};

const deriveOrderPaymentStatus = (payments: Array<{ amount: { toNumber(): number }; status: PaymentStatus; refunds: Array<{ amount: { toNumber(): number }; status: string }> }>, total: number) => {
  const captured = payments.filter((payment) => ['PAID', 'REFUND_PENDING', 'REFUNDED'].includes(payment.status)).reduce((sum, payment) => sum + payment.amount.toNumber(), 0);
  const refunded = payments.flatMap((payment) => payment.refunds).filter((refund) => refund.status === 'COMPLETED').reduce((sum, refund) => sum + refund.amount.toNumber(), 0);
  if (captured > 0 && refunded >= captured) return 'REFUNDED';
  if (payments.some((payment) => payment.status === 'REFUND_PENDING') || payments.some((payment) => payment.refunds.some((refund) => ['PENDING', 'APPROVED', 'PROCESSING'].includes(refund.status)))) return 'REFUND_PENDING';
  if (captured >= total) return 'PAID';
  if (payments.some((payment) => payment.status === 'FAILED') && !payments.some((payment) => payment.status === 'PENDING')) return 'FAILED';
  return 'PENDING';
};

const getPayment = async (auth: IAuthUser, paymentId: string) => {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: paymentInclude });
  if (!payment) throw notFound();
  assertReadAccess(auth, payment);
  return { ...payment, amount: payment.amount.toFixed(2) };
};

const listOrderPayments = async (auth: IAuthUser, orderId: string) => {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { branch: { select: { id: true } }, customer: { select: { userId: true } }, payments: { include: { refunds: true, events: true }, orderBy: { createdAt: 'asc' } } } });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  if (order.customer?.userId !== auth.userId) requireMember(auth, ['ADMIN', 'MANAGER', 'STAFF'], order.businessId, order.branchId);
  return {
    items: order.payments.map((payment) => ({ ...payment, amount: payment.amount.toFixed(2) })),
    paymentStatus: deriveOrderPaymentStatus(order.payments, order.grandTotal.toNumber()),
  };
};

const transitionOfflinePayment = async (auth: IAuthUser, paymentId: string, action: 'collect' | 'verify' | 'reconcile', result?: 'PAID' | 'FAILED', reason?: string) => {
  const payment = await prisma.$transaction(async (tx) => {
    const target = await tx.payment.findUnique({ where: { id: paymentId }, select: { orderId: true } });
    if (!target) throw notFound();
    // Lock the order first, as order transitions do, so it cannot be cancelled while the payment is recorded.
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${target.orderId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { select: { businessId: true, branchId: true, orderStatus: true } } } });
    const adminOnly = action === 'reconcile';
    const member = requireMember(auth, adminOnly ? ['ADMIN'] : ['ADMIN', 'MANAGER', 'STAFF'], payment.businessId, payment.order.branchId);
    if (payment.method === 'ONLINE') throw new AppError(httpStatus.FORBIDDEN, 'Online payments can change only through a verified provider event');
    if (payment.status !== 'PENDING') throw conflict('Only pending payments can be changed');
    if (CLOSED_ORDER_STATUSES.includes(payment.order.orderStatus)) throw conflict('Payments of a cancelled, rejected, expired or undelivered order cannot be changed');
    if (action === 'collect' && !['CASH', 'COD', 'PAY_AT_PICKUP'].includes(payment.method)) throw conflict('This payment method cannot be collected as cash');
    if (action === 'verify' && !['COD', 'PAY_AT_PICKUP'].includes(payment.method)) throw conflict('Only COD or pay-at-pickup payments can be verified offline');
    const status = action === 'reconcile' ? result : 'PAID';
    if (!status) throw new AppError(httpStatus.BAD_REQUEST, 'A reconciliation status is required');
    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: { status, ...(status === 'PAID' ? { paidAt: new Date() } : {}), ...(action === 'collect' ? { collectedByMemberId: member.id } : { verifiedByMemberId: member.id }) },
      include: paymentInclude,
    });
    await auditLog(tx, { businessId: payment.businessId, branchId: payment.order.branchId, actorUserId: auth.userId, actorMemberId: member.id, action: `PAYMENT_${action.toUpperCase()}_${status}`, entityType: 'Payment', entityId: paymentId, metadata: { method: payment.method, amount: payment.amount.toFixed(2), reason: reason ?? null } });
    return { ...updated, amount: updated.amount.toFixed(2) };
  });
  await announceOrder(payment.orderId);
  return payment;
};

export const PaymentService = { getPayment, listOrderPayments, recordCash: (auth: IAuthUser, id: string) => transitionOfflinePayment(auth, id, 'collect'), verifyOffline: (auth: IAuthUser, id: string) => transitionOfflinePayment(auth, id, 'verify'), reconcile: (auth: IAuthUser, id: string, status: 'PAID' | 'FAILED', reason: string) => transitionOfflinePayment(auth, id, 'reconcile', status, reason) };
