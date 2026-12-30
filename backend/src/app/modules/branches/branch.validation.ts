import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const branchFields = {
    name: z.string().trim().min(1).max(160),
    code: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/),
    address: z.string().trim().max(500).nullable(),
    phone: z.string().trim().max(40).nullable(),
};

export const branchIdSchema = uuid;
export const assignmentIdSchema = uuid;
export const memberIdSchema = uuid;
export const businessIdSchema = uuid;

export const branchListQuerySchema = z.object({
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    search: z.string().trim().max(100).optional(),
}).strict();

export const createBranchSchema = z.object({
    name: branchFields.name,
    code: branchFields.code,
    address: branchFields.address.optional(),
    phone: branchFields.phone.optional(),
    deliveryCoverage: z.record(z.string(), z.json()).nullable().optional(),
}).strict();

export const updateBranchSchema = z.object({
    name: branchFields.name.optional(),
    code: branchFields.code.optional(),
    address: branchFields.address.optional(),
    phone: branchFields.phone.optional(),
    deliveryCoverage: z.record(z.string(), z.json()).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'At least one branch field is required' });

export const createAssignmentSchema = z.object({
    businessMemberId: memberIdSchema,
    activeFrom: z.iso.datetime({ offset: true }).optional(),
    activeTo: z.iso.datetime({ offset: true }).nullable().optional(),
}).strict();

export const updateAssignmentSchema = z.object({
    activeFrom: z.iso.datetime({ offset: true }).optional(),
    activeTo: z.iso.datetime({ offset: true }).nullable().optional(),
    status: z.enum(['ACTIVE', 'ENDED']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'At least one assignment field is required' });

export const suspendMembershipSchema = z.object({
    branchId: branchIdSchema.optional(),
    reason: z.string().trim().min(1).max(1000),
    endsAt: z.iso.datetime({ offset: true }).nullable().optional(),
}).strict();

export const reactivateMembershipSchema = z.object({ branchId: branchIdSchema.optional() }).strict();

export type TBranchListQuery = z.infer<typeof branchListQuerySchema>;
export type TCreateBranchPayload = z.infer<typeof createBranchSchema>;
export type TUpdateBranchPayload = z.infer<typeof updateBranchSchema>;
export type TCreateAssignmentPayload = z.infer<typeof createAssignmentSchema>;
export type TUpdateAssignmentPayload = z.infer<typeof updateAssignmentSchema>;
export type TSuspendMembershipPayload = z.infer<typeof suspendMembershipSchema>;
