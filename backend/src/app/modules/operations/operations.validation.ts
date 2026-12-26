import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const dates = {
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  branchId: uuid.optional(),
};

export const reportQuerySchema = z.object(dates).strict().superRefine((value, context) => {
  if (value.from && value.to && value.from > value.to) context.addIssue({ code: 'custom', path: ['from'], message: 'from must be on or before to' });
});

export const inventoryReportQuerySchema = z.object({
  branchId: uuid.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  lowStockOnly: z.enum(['true', 'false']).default('false'),
}).strict();

export const auditLogQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  branchId: uuid.optional(),
  action: z.string().trim().min(1).max(100).optional(),
  entityType: z.string().trim().min(1).max(100).optional(),
  actorUserId: uuid.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict().superRefine((value, context) => {
  if (value.from && value.to && value.from > value.to) context.addIssue({ code: 'custom', path: ['from'], message: 'from must be on or before to' });
});

export const businessIdSchema = uuid;
export const auditLogIdSchema = uuid;
export type TReportQuery = z.infer<typeof reportQuerySchema>;
export type TInventoryReportQuery = z.infer<typeof inventoryReportQuerySchema>;
export type TAuditLogQuery = z.infer<typeof auditLogQuerySchema>;
