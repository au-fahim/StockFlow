import { prisma } from './prisma';
import { emitToUser } from './realtime';

/** Tells the customer's open pages that an order changed. Call this after the transaction commits; it never fails the caller. */
export async function announceOrder(orderId: string) {
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { orderStatus: true, customer: { select: { userId: true } } } });
    if (order?.customer) emitToUser(order.customer.userId, 'order.updated', { orderId, status: order.orderStatus });
  } catch (error) {
    console.error('Order update could not be announced:', error);
  }
}
