import { z } from 'zod';

const slug = z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i);
const uuid = z.uuid('ID must be a valid UUID');
const price = z.coerce.number().min(0).max(100_000_000);
// Uploaded images have a full address; the demo images are files of the website itself.
const imageUrl = z.union([z.url({ protocol: /^https?$/ }), z.string().max(500).regex(/^\/(?!\/)[\w./-]+$/)], 'Enter an image address that starts with http://, https:// or /');
// Blocks addresses such as javascript: that would run code in a customer's browser.
const href = z.string().trim().min(1).max(500).refine(
  (value) => !/[\u0000-\u001f]/.test(value) && (/^(https?|mailto|tel):/i.test(value) || !/^[^/?#]*:/.test(value)),
  'Enter a link that starts with /, http:// or https://',
);

export const storefrontSlugSchema = slug;
export const storefrontProductParamsSchema = z.object({ businessSlug: slug, slug }).strict();
export const storefrontBranchParamsSchema = z.object({ businessSlug: slug, branchId: uuid }).strict();
export const storefrontListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  categoryId: uuid.optional(),
  categorySlug: slug.optional(),
  branchId: uuid.optional(),
  minPrice: price.optional(),
  maxPrice: price.optional(),
  inStock: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  sort: z.enum(['name', 'name-desc', 'newest', 'price', 'price-desc']).default('name'),
}).strict();
export const storefrontCategoryQuerySchema = z.object({ branchId: uuid.optional() }).strict();
export const storefrontBrandingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  logoUrl: imageUrl.nullable(),
  faviconUrl: imageUrl.nullable(),
  description: z.string().trim().max(500),
  managerMemberIds: z.array(z.string().uuid('Manager access contains an invalid membership ID')).max(100).optional(),
  heroSlides: z.array(z.object({ id: z.string().min(1).max(80), title: z.string().trim().min(1).max(140), subtitle: z.string().trim().max(300), imageUrl, href, ctaLabel: z.string().trim().min(1).max(60) }).strict()).max(8),
  promoCards: z.array(z.object({ id: z.string().min(1).max(80), title: z.string().trim().min(1).max(140), subtitle: z.string().trim().max(300), imageUrl, href, ctaLabel: z.string().trim().min(1).max(60) }).strict()).max(8),
  homeSections: z.object({ highlighted: z.array(z.string().uuid('Product group contains an invalid product ID')).max(20), trending: z.array(z.string().uuid('Product group contains an invalid product ID')).max(20), newArrivals: z.array(z.string().uuid('Product group contains an invalid product ID')).max(20), mostWanted: z.array(z.string().uuid('Product group contains an invalid product ID')).max(20), hotSelling: z.array(z.string().uuid('Product group contains an invalid product ID')).max(20) }).strict(),
}).strict();

export const pickupBranchesSchema = z.object({
  items: z.array(z.object({ variantId: uuid, quantity: z.number().int().min(1).max(10000) }).strict()).min(1).max(100),
}).strict();

export type TPickupBranches = z.infer<typeof pickupBranchesSchema>;
export type TStorefrontListQuery = z.infer<typeof storefrontListQuerySchema>;
