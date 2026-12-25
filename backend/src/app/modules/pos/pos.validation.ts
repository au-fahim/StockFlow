import z from 'zod';
import { itemsSchema } from '../orders/order.validation';

const money = z.number().nonnegative().max(9_999_999_999).multipleOf(0.01);

export const cartSchema = z.object({
  items: itemsSchema,
  discount: z
    .discriminatedUnion('type', [
      z.object({ type: z.literal('FIXED'), value: money }),
      z.object({ type: z.literal('PERCENT'), value: z.number().min(0).max(100) }),
    ])
    .optional(),
});
export const saleSchema = cartSchema.extend({
  branchId: z.uuid(),
  payment: z.object({ method: z.literal('CASH'), amount: money }),
});
export const searchQuery = z.object({ search: z.string().trim().max(100).default('') });
export const barcodeParam = z.string().trim().min(1).max(64);
