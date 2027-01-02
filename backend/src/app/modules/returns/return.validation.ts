import z from 'zod';

export const portalFilterSchema = z.object({ businessId: z.uuid().optional() });
export const myOrdersFilterSchema = z.object({ orderNumber: z.string().trim().min(1).max(50).optional() });

export const createReturnSchema = z.object({
  orderId: z.uuid(),
  reason: z.string().trim().min(5).max(300),
  items: z.array(z.object({ orderItemId: z.uuid(), quantity: z.int().positive() })).min(1),
});
export const inspectSchema = z.object({
  items: z
    .array(z.object({ orderItemId: z.uuid(), condition: z.enum(['SELLABLE', 'DAMAGED']) }))
    .min(1),
});
export const noteSchema = z.object({ note: z.string().trim().min(3).max(300) });
export const refundCreateSchema = z.object({
  paymentId: z.uuid(),
  amount: z.number().finite().positive().max(9999999999.99),
  reason: z.string().trim().min(3).max(300),
}).strict();
export const refundResolveSchema = z.object({ sent: z.boolean() }).strict();
