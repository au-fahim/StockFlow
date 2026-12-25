import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const positiveQuantity = z.number().int().min(1).max(1000000);
export const businessIdSchema = uuid;
export const transferIdSchema = uuid;

export const transferListQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'DISPATCHED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'DISCREPANCY', 'CANCELLED']).optional(),
    branchId: uuid.optional(),
}).strict();

export const createTransferSchema = z.object({
    sourceBranchId: uuid,
    destinationBranchId: uuid,
    reason: z.string().trim().max(1000).optional(),
    items: z.array(z.object({ variantId: uuid, requestedQty: positiveQuantity }).strict()).min(1).max(100),
}).strict().refine((payload) => payload.sourceBranchId !== payload.destinationBranchId, {
    message: 'Source and destination branches must be different', path: ['destinationBranchId'],
}).refine((payload) => new Set(payload.items.map((item) => item.variantId)).size === payload.items.length, {
    message: 'A variant may appear only once in a transfer', path: ['items'],
});

export const transferReasonSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict();

export const dispatchTransferSchema = z.object({
    items: z.array(z.object({ itemId: uuid, dispatchedQty: positiveQuantity }).strict()).min(1).max(100),
}).strict().refine((payload) => new Set(payload.items.map((item) => item.itemId)).size === payload.items.length, {
    message: 'A transfer item may appear only once per dispatch', path: ['items'],
});

export const receiveTransferSchema = z.object({
    items: z.array(z.object({
        itemId: uuid,
        receivedQty: positiveQuantity,
        acceptedQty: z.number().int().min(0).max(1000000),
        damagedQty: z.number().int().min(0).max(1000000),
        reason: z.string().trim().max(1000).optional(),
    }).strict().refine((item) => item.acceptedQty + item.damagedQty === item.receivedQty, {
        message: 'Accepted and damaged quantities must add up to received quantity',
    })).min(1).max(100),
}).strict().refine((payload) => new Set(payload.items.map((item) => item.itemId)).size === payload.items.length, {
    message: 'A transfer item may appear only once per receipt', path: ['items'],
});

export const discrepancySchema = z.object({
    reason: z.string().trim().min(1).max(1000),
    metadata: z.record(z.string(), z.json()).optional(),
}).strict();

export type TTransferListQuery = z.infer<typeof transferListQuerySchema>;
export type TCreateTransferPayload = z.infer<typeof createTransferSchema>;
export type TDispatchTransferPayload = z.infer<typeof dispatchTransferSchema>;
export type TReceiveTransferPayload = z.infer<typeof receiveTransferSchema>;
