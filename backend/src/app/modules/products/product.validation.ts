import { z } from 'zod';

const name = z.string().trim().min(1).max(160);
const sku = z.string().trim().min(1).max(100);
const money = z.coerce.number().finite().min(0).max(9999999999.99);
const attributes = z.record(z.string(), z.unknown()).nullable().optional();

export const productIdSchema = z.uuid('Product ID must be a valid UUID');
export const variantIdSchema = z.uuid('Variant ID must be a valid UUID');
export const imageIdSchema = z.uuid('Image ID must be a valid UUID');
export const businessIdSchema = z.uuid('Business ID must be a valid UUID');
export const branchIdSchema = z.uuid('Branch ID must be a valid UUID');

export const branchAvailabilitySchema = z.object({
    isAvailable: z.boolean(),
}).strict();

export const productListQuerySchema = z.object({
    search: z.string().trim().max(100).optional(),
    categoryId: z.uuid().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

const variantPayload = z.object({
    variantName: z.string().trim().min(1).max(160),
    attributes,
    barcode: z.string().trim().min(1).max(100).nullable().optional(),
    basePrice: money,
    costPrice: money.nullable().optional(),
}).strict();

const imagePayload = z.object({
    url: z.string().trim().url().max(2048),
    variantId: z.uuid().nullable().optional(),
    sortOrder: z.number().int().min(0).max(10000).optional(),
}).strict();

export const createProductSchema = z.object({
    categoryId: z.uuid(),
    name,
    sku,
    description: z.string().trim().max(10000).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
    variants: z.array(variantPayload).min(1).max(100),
    images: z.array(imagePayload.omit({ variantId: true })).max(100).optional(),
}).strict();

export const updateProductSchema = z.object({
    categoryId: z.uuid().optional(),
    name: name.optional(),
    sku: sku.optional(),
    description: z.string().trim().max(10000).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
    message: 'At least one product field is required to update',
});

export const createVariantSchema = variantPayload;
export const updateVariantSchema = variantPayload.partial().strict().refine((value) => Object.keys(value).length > 0, {
    message: 'At least one variant field is required to update',
});
export const createImageSchema = imagePayload;
export const updateImageSchema = z.object({
    url: imagePayload.shape.url.optional(),
    variantId: z.uuid().nullable().optional(),
    sortOrder: imagePayload.shape.sortOrder,
}).strict().refine((value) => Object.keys(value).length > 0, {
    message: 'At least one image field is required to update',
});

export type TProductListQuery = z.infer<typeof productListQuerySchema>;
export type TCreateProductPayload = z.infer<typeof createProductSchema>;
export type TUpdateProductPayload = z.infer<typeof updateProductSchema>;
export type TCreateVariantPayload = z.infer<typeof createVariantSchema>;
export type TUpdateVariantPayload = z.infer<typeof updateVariantSchema>;
export type TCreateImagePayload = z.infer<typeof createImageSchema>;
export type TUpdateImagePayload = z.infer<typeof updateImageSchema>;
export type TBranchAvailabilityPayload = z.infer<typeof branchAvailabilitySchema>;
