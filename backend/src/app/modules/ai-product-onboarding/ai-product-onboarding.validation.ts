import { z } from 'zod';
import { isIP } from 'node:net';

const safeImageUrl = z.string().url().max(2048).refine((value) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    return url.protocol === 'https:' && !url.username && !url.password && isIP(host) === 0 &&
      host !== 'localhost' && !host.endsWith('.localhost') && !host.endsWith('.local') && !host.endsWith('.internal');
  } catch { return false; }
}, 'Image URL must be a public HTTPS URL');

export const onboardingSchema = z.object({
  text: z.string().trim().min(1).max(2000).optional(),
  imageUrl: safeImageUrl.optional(),
  categoryId: z.uuid().optional(),
  brandHint: z.string().trim().max(120).optional(),
  modelHint: z.string().trim().max(120).optional(),
}).strict().refine((value) => Boolean(value.text || value.imageUrl), 'Provide product text or an image URL');

export const draftIdSchema = z.uuid();
export const draftStatusSchema = z.enum(['DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED']).optional();
export const updateDraftSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  attributes: z.record(z.string(), z.unknown()).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const reviewSchema = z.object({ note: z.string().trim().max(1000).optional() }).strict();
export const approveDraftSchema = z.object({
  note: z.string().trim().max(1000).optional(),
  categoryId: z.uuid().optional(),
  sku: z.string().trim().min(1).max(100),
  variants: z.array(z.object({
    variantName: z.string().trim().min(1).max(160),
    attributes: z.record(z.string(), z.unknown()).nullable().optional(),
    barcode: z.string().trim().min(1).max(100).nullable().optional(),
    basePrice: z.number().finite().min(0).max(9999999999.99),
    costPrice: z.number().finite().min(0).max(9999999999.99).nullable().optional(),
  }).strict()).min(1).max(100),
}).strict();

export const modelDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(10000).nullable(),
  suggestedCategoryId: z.string().uuid().nullable(),
  attributes: z.record(z.string(), z.unknown()).nullable(),
  tags: z.array(z.string().trim().min(1).max(80)).max(30),
  seoTitle: z.string().trim().max(160).nullable(),
  seoDescription: z.string().trim().max(320).nullable(),
}).strict();
