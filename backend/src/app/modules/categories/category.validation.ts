import { z } from 'zod';

const categoryNameSchema = z.string('Name is required').trim().min(1, 'Name is required');

export const categoryIdSchema = z.uuid('Category ID must be a valid UUID');
export const categoryBusinessIdSchema = z.uuid('Business ID must be a valid UUID');

export const createCategorySchema = z
    .object(
        {
            name: categoryNameSchema,
            parentId: z.uuid('Parent category ID must be a valid UUID').optional(),
        },
        'Please provide a valid object',
    )
    .strict();

export const updateCategorySchema = z
    .object(
        {
            name: categoryNameSchema.optional(),
            parentId: z.uuid('Parent category ID must be a valid UUID').nullable().optional(),
            status: z.enum(['ACTIVE', 'INACTIVE'], 'Invalid category status').optional(),
        },
        'Please provide a valid object',
    )
    .strict()
    .refine((payload) => Object.keys(payload).length > 0, {
        message: 'At least one category field is required to update',
    });

export const categoryListQuerySchema = z
    .object({
        search: z.string().trim().max(100, 'Search must be 100 characters or fewer').optional(),
        status: z.enum(['ACTIVE', 'INACTIVE'], 'Invalid category status').optional(),
        tree: z.enum(['true', 'false'], 'Tree must be true or false').optional(),
    })
    .strict();
