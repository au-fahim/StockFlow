import { OrderService } from './order.service';

/** Checks every minute. A run that is still busy is not started again. */
export function startOrderExpiry() {
  let busy = false;
  return setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await OrderService.expireOverdue();
    } catch (error) {
      console.error('Order expiry failed:', error);
    } finally {
      busy = false;
    }
  }, 60_000).unref();
}
