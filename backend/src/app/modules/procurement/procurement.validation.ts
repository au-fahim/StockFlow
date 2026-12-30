import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const text = (max: number) => z.string().trim().max(max);
const quantity = z.number().int().min(1).max(1000000);
const unitCost = z.number().finite().min(0).max(9999999999.99);

export const supplierIdSchema = uuid;
export const purchaseOrderIdSchema = uuid;
export const goodsReceiptIdSchema = uuid;
export const businessIdSchema = uuid;
export const purchaseOrderIdBodySchema = z.object({ purchaseOrderId: uuid }).strict();

export const supplierListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: text(100).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
}).strict();

export const supplierPayloadSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contactName: text(200).nullable().optional(),
  email: z.email().max(320).nullable().optional(),
  phone: text(40).nullable().optional(),
  address: text(1000).nullable().optional(),
  notes: text(2000).nullable().optional(),
}).strict();
export const supplierUpdateSchema = supplierPayloadSchema.partial().strict().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one supplier field is required to update',
});

export const purchaseOrderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED']).optional(),
  branchId: uuid.optional(),
  supplierId: uuid.optional(),
}).strict();

const purchaseOrderItemSchema = z.object({ variantId: uuid, quantity, unitCost }).strict();
const purchaseOrderFields = {
  supplierId: uuid,
  destinationBranchId: uuid,
  notes: text(2000).nullable().optional(),
  items: z.array(purchaseOrderItemSchema).min(1).max(100),
};
const uniquePurchaseOrderItems = (value: { items: Array<{ variantId: string }> }) => new Set(value.items.map((item) => item.variantId)).size === value.items.length;
export const purchaseOrderPayloadSchema = z.object(purchaseOrderFields).strict().refine(uniquePurchaseOrderItems, {
  message: 'A product variant may appear only once in a purchase order', path: ['items'],
});
export const purchaseOrderUpdateSchema = z.object(purchaseOrderFields).partial().strict().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one purchase order field is required to update',
}).refine((value) => !value.items || uniquePurchaseOrderItems({ items: value.items }), {
  message: 'A product variant may appear only once in a purchase order', path: ['items'],
});

export const goodsReceiptListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'DISCREPANCY']).optional(),
  branchId: uuid.optional(),
  purchaseOrderId: uuid.optional(),
}).strict();

export const submitGoodsReceiptSchema = z.object({
  items: z.array(z.object({
    itemId: uuid,
    receivedQty: z.number().int().min(0).max(1000000),
    acceptedQty: z.number().int().min(0).max(1000000),
    damagedQty: z.number().int().min(0).max(1000000),
    reason: text(1000).optional(),
  }).strict().refine((item) => item.acceptedQty + item.damagedQty === item.receivedQty, {
    message: 'Accepted and damaged quantities must add up to received quantity',
  })).min(1).max(100),
}).strict().refine((value) => new Set(value.items.map((item) => item.itemId)).size === value.items.length, {
  message: 'A receipt item may appear only once', path: ['items'],
});

export const discrepancySchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict();

export type TSupplierListQuery = z.infer<typeof supplierListQuerySchema>;
export type TSupplierPayload = z.infer<typeof supplierPayloadSchema>;
export type TSupplierUpdatePayload = z.infer<typeof supplierUpdateSchema>;
export type TPurchaseOrderListQuery = z.infer<typeof purchaseOrderListQuerySchema>;
export type TPurchaseOrderPayload = z.infer<typeof purchaseOrderPayloadSchema>;
export type TPurchaseOrderUpdatePayload = z.infer<typeof purchaseOrderUpdateSchema>;
export type TGoodsReceiptListQuery = z.infer<typeof goodsReceiptListQuerySchema>;
export type TSubmitGoodsReceiptPayload = z.infer<typeof submitGoodsReceiptSchema>;
