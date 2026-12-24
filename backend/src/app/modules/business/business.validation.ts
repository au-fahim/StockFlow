import z from 'zod';

export const createBusinessSchema = z.object(
    {
        name: z.string('Name is required').trim().min(1, 'Name is required'),
        settings: z
            .record(z.string(), z.json(), 'Settings must be a valid object')
            .optional(),
    },
    'Please provide a valid object',
);

export const updateBusinessSchema = z
    .object(
        {
            name: z.string('Name is required').trim().min(1, 'Name is required').optional(),
            slug: z
                .string('Slug is required')
                .trim()
                .min(1, 'Slug is required')
                .regex(
                    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                    'Slug can only contain lowercase letters, numbers, and hyphens',
                )
                .optional(),
            status: z
                .enum(
                    ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'],
                    'Invalid business status',
                )
                .optional(),
            settings: z
                .record(z.string(), z.json(), 'Settings must be a valid object')
                .optional(),
        },
        'Please provide a valid object',
    )
    .refine((payload) => Object.keys(payload).length > 0, {
        message: 'At least one business field is required to update',
    });

export const businessIdSchema = z.uuid('Business ID must be a valid UUID');
