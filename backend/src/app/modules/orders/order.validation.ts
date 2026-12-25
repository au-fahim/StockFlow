import z from 'zod';
import { OrderSource, OrderStatus } from '../../../generated/prisma/enums';
import { pageQuery } from '../../utils/request';

const reason = z.string().trim().min(3).max(300);

export const listOrdersQuery = pageQuery.extend({
  branchId: z.uuid().optional(),
  status: z.enum(OrderStatus).optional(),
  source: z.enum(OrderSource).optional(),
  search: z.string().trim().max(50).optional(),
});
export const reasonSchema = z.object({ reason });
export const cancelSchema = z.object({ reason: reason.optional() });
export const statusSchema = z.object({
  status: z.enum(['PROCESSING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY']),
});
export const pickupSchema = z.object({ code: z.string().regex(/^\d{6}$/, '6 digits') });

/** Shared by POS and checkout. Prices are never accepted from the client. */
export const itemsSchema = z
  .array(z.object({ variantId: z.uuid(), quantity: z.int().min(1).max(999) }))
  .min(1)
  .max(100);
