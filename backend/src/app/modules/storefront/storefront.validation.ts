import { z } from 'zod';

const slug = z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i);
const uuid = z.uuid('ID must be a valid UUID');

export const storefrontSlugSchema = slug;
export const storefrontProductParamsSchema = z.object({ businessSlug: slug, slug }).strict();
export const storefrontBranchParamsSchema = z.object({ businessSlug: slug, branchId: uuid }).strict();
export const storefrontListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  categoryId: uuid.optional(),
  branchId: uuid.optional(),
}).strict();
export const storefrontCategoryQuerySchema = z.object({ branchId: uuid.optional() }).strict();
export const storefrontBrandingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  logoUrl: z.url().nullable(),
  description: z.string().trim().max(500),
  managerMemberIds: z.array(uuid).max(100).optional(),
}).strict();

export type TStorefrontListQuery = z.infer<typeof storefrontListQuerySchema>;
