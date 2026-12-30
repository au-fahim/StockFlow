import z from 'zod';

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
      status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED'], 'Invalid business status').optional(),
      settings: z.record(z.string(), z.json(), 'Settings must be a valid object').optional(),
    },
    'Please provide a valid object',
  )
  .strict()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one business field is required to update',
  });

export const businessIdSchema = z.uuid('Business ID must be a valid UUID');

export const addBusinessAdminSchema = z
  .object(
    {
      email: z.email('A valid email is required').trim().toLowerCase(),
    },
    'Please provide a valid object',
  )
  .strict();

export const createBusinessMemberSchema = z
  .object(
    {
      email: z.email('A valid email is required').trim().toLowerCase(),
      password: z.string().min(8, 'Password needs at least 8 characters').max(72),
      role: z.enum(['MANAGER', 'STAFF'], 'Role must be MANAGER or STAFF'),
    },
    'Please provide a valid object',
  )
  .strict();

export const memberIdSchema = z.uuid('Member ID must be a valid UUID');

export const businessMemberListQuerySchema = z
  .object({
    role: z.enum(['ADMIN', 'MANAGER', 'STAFF']).optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'REMOVED']).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const updateAdminMembershipSchema = z
  .object({
    role: z.enum(['ADMIN', 'MANAGER', 'STAFF']),
  })
  .strict();

export const suspensionSchema = z
  .object({
    reason: z.string().trim().min(1).max(1000),
  })
  .strict();
