import type z from 'zod';
import type {
    categoryListQuerySchema,
    createCategorySchema,
    updateCategorySchema,
} from './category.validation';

export type TCreateCategoryPayload = z.infer<typeof createCategorySchema>;
export type TUpdateCategoryPayload = z.infer<typeof updateCategorySchema>;
export type TCategoryListQuery = z.infer<typeof categoryListQuerySchema>;
