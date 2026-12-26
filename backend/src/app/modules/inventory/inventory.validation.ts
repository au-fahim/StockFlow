import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
export const branchIdSchema = uuid;
export const variantIdSchema = uuid;
export const requestIdSchema = uuid;
export const businessIdSchema = uuid;

const pageQuery = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const inventoryListQuerySchema = z.object({
    ...pageQuery,
    search: z.string().trim().max(100).optional(),
    lowStockOnly: z.enum(['true', 'false']).optional(),
}).strict();

export const inventoryLedgerQuerySchema = z.object({
    ...pageQuery,
    variantId: uuid.optional(),
    movementType: z.enum(['PURCHASE_RECEIPT', 'POS_SALE', 'ORDER_RESERVATION', 'RESERVATION_RELEASE', 'TRANSFER_DISPATCH', 'TRANSFER_RECEIPT', 'RETURN_RESTOCK', 'STOCK_ADJUSTMENT']).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
}).strict().refine((query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to), {
    message: 'from must be before or equal to to',
});

export const adjustmentListQuerySchema = z.object({
    ...pageQuery,
    branchId: uuid.optional(),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
}).strict();

export const createAdjustmentSchema = z.object({
    branchId: uuid,
    variantId: uuid,
    requestedDelta: z.number().int().min(-1000000).max(1000000).refine((value) => value !== 0, 'Adjustment quantity cannot be zero'),
    reason: z.string().trim().min(1).max(1000),
}).strict();

export const rejectAdjustmentSchema = z.object({
    reason: z.string().trim().min(1).max(1000),
}).strict();

export type TInventoryListQuery = z.infer<typeof inventoryListQuerySchema>;
export type TInventoryLedgerQuery = z.infer<typeof inventoryLedgerQuerySchema>;
export type TAdjustmentListQuery = z.infer<typeof adjustmentListQuerySchema>;
export type TCreateAdjustmentPayload = z.infer<typeof createAdjustmentSchema>;
