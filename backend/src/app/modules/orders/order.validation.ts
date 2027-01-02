import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const quantity = z.number().int().min(1).max(10000);
// A Bangladeshi mobile number, or any other number written with its country code.
const mobile = z.string().trim().transform((value) => value.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^(?:(?:\+?88)?01[3-9]\d{8}|\+\d{7,15})$/, 'Enter a valid mobile number, such as 01712345678'));
const search = z.string().trim().max(100).optional();

export const branchIdSchema = uuid;
export const orderIdSchema = uuid;
export const barcodeSchema = z.string().trim().min(1).max(128);
export const posProductQuerySchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search }).strict();
const orderItemsSchema = z.array(z.object({ variantId: uuid, quantity }).strict()).min(1).max(100).refine((items) => new Set(items.map((item) => item.variantId)).size === items.length, {
  message: 'A product variant may appear only once in an order',
});

export const posCartValidationSchema = z.object({ items: orderItemsSchema }).strict();
export const createPosOrderSchema = z.object({
  branchId: uuid,
  idempotencyKey: z.string().trim().min(8).max(200),
  customerId: uuid.optional(),
  customerName: z.string().trim().min(2).max(100).optional(),
  customerPhone: mobile.optional(),
  items: orderItemsSchema,
  paymentMethod: z.literal('CASH').default('CASH'),
}).strict();

export const orderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['PENDING_BRANCH_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'DELIVERY_FAILED']).optional(),
  source: z.enum(['ONLINE', 'POS']).optional(),
  branchId: uuid.optional(),
}).strict();

export const orderReasonSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict();
export const updateOrderStatusSchema = z.object({
  status: z.enum(['PROCESSING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED', 'DELIVERY_FAILED']),
  reason: z.string().trim().max(1000).optional(),
}).strict();

export type TPosProductQuery = z.infer<typeof posProductQuerySchema>;
export type TCartItemInput = z.infer<typeof posCartValidationSchema>['items'][number];
export type TCreatePosOrderPayload = z.infer<typeof createPosOrderSchema>;
export type TOrderListQuery = z.infer<typeof orderListQuerySchema>;
export type TUpdateOrderStatusPayload = z.infer<typeof updateOrderStatusSchema>;
