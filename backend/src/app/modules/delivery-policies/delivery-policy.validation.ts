import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const areaType = z.enum(['ALL', 'REGION', 'CITY', 'POSTAL_CODE']);

const policyFields = {
  name: z.string().trim().min(2).max(100),
  areaType,
  areaValue: z.string().trim().min(1).max(100).nullable().optional(),
  fee: z.coerce.number().min(0).max(10000000),
  isActive: z.boolean(),
  startsAt: z.iso.datetime({ offset: true }).nullable(),
  endsAt: z.iso.datetime({ offset: true }).nullable(),
};

export const createDeliveryPolicySchema = z.object({
  name: policyFields.name,
  areaType,
  areaValue: policyFields.areaValue,
  fee: policyFields.fee,
  isActive: z.boolean().default(true),
  startsAt: policyFields.startsAt.optional(),
  endsAt: policyFields.endsAt.optional(),
  branchId: uuid.optional(),
}).strict().superRefine((value, context) => {
  if (value.areaType === 'ALL' && value.areaValue) context.addIssue({ code: 'custom', path: ['areaValue'], message: 'ALL area policies do not use an area value' });
  if (value.areaType !== 'ALL' && !value.areaValue) context.addIssue({ code: 'custom', path: ['areaValue'], message: 'An area value is required for this area type' });
  if (value.startsAt && value.endsAt && new Date(value.startsAt) >= new Date(value.endsAt)) context.addIssue({ code: 'custom', path: ['endsAt'], message: 'End time must be after start time' });
});

export const updateDeliveryPolicySchema = z.object({
  name: policyFields.name.optional(),
  areaType: areaType.optional(),
  areaValue: policyFields.areaValue,
  fee: policyFields.fee.optional(),
  isActive: policyFields.isActive.optional(),
  startsAt: policyFields.startsAt.optional(),
  endsAt: policyFields.endsAt.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'At least one policy field is required' });

export const deliveryPolicyIdSchema = uuid;
export const businessIdSchema = uuid;
export const branchIdSchema = uuid;

export type TCreateDeliveryPolicy = z.infer<typeof createDeliveryPolicySchema>;
export type TUpdateDeliveryPolicy = z.infer<typeof updateDeliveryPolicySchema>;
