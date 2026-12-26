import { z } from 'zod';

const branchNameSchema = z.string('Name is required').trim().min(1, 'Name is required');
const branchCodeSchema = z
  .string('Code is required')
  .trim()
  .min(1, 'Code is required')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Code can only contain lowercase letters, numbers, and hyphens',
  );

export const branchIdSchema = z.uuid('Branch ID must be a valid UUID');
export const branchBusinessIdSchema = z.uuid('Business ID must be a valid UUID');

export const createBranchSchema = z
  .object(
    {
      name: branchNameSchema,
      code: branchCodeSchema,
      address: z.string().trim().min(1, 'Address is required').optional(),
      phone: z.string().trim().min(1, 'Phone is required').optional(),
      deliveryCoverage: z
        .record(z.string(), z.json(), 'Delivery coverage must be a valid object')
        .optional(),
    },
    'Please provide a valid object',
  )
  .strict();

export const updateBranchSchema = z
  .object(
    {
      name: branchNameSchema.optional(),
      code: branchCodeSchema.optional(),
      address: z.string().trim().min(1, 'Address is required').nullable().optional(),
      phone: z.string().trim().min(1, 'Phone is required').nullable().optional(),
      deliveryCoverage: z
        .record(z.string(), z.json(), 'Delivery coverage must be a valid object')
        .nullable()
        .optional(),
      status: z.enum(['ACTIVE', 'INACTIVE'], 'Invalid branch status').optional(),
    },
    'Please provide a valid object',
  )
  .strict()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one branch field is required to update',
  });

export const branchListQuerySchema = z
  .object({
    search: z.string().trim().max(100, 'Search must be 100 characters or fewer').optional(),
    status: z.enum(['ACTIVE', 'INACTIVE'], 'Invalid branch status').optional(),
  })
  .strict();
