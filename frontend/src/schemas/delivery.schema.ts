import { z } from 'zod';
import { requiredText, text, toIso } from './shared';

const MAX_FEE = 10_000_000;
const moment = z.string().transform((value) => (value ? toIso(value) : null));

export const deliveryPolicySchema = z
  .object({
    name: requiredText(2, 100, 'Use at least 2 characters.'),
    fee: z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, 'Enter a fee such as 60 or 60.50.')
      .refine((value) => Number(value) <= MAX_FEE, 'This fee is too high.')
      .transform(Number),
    areaType: z.enum(['ALL', 'REGION', 'CITY', 'POSTAL_CODE']),
    areaValue: text(100),
    /** Empty for the whole business. */
    branchId: z.string().transform((value) => value || undefined),
    startsAt: moment,
    endsAt: moment,
    isActive: z.boolean(),
  })
  .superRefine(({ areaType, areaValue, startsAt, endsAt }, context) => {
    if (areaType !== 'ALL' && !areaValue) context.addIssue({ code: 'custom', path: ['areaValue'], message: 'Enter the name of the area.' });
    if (startsAt && endsAt && endsAt <= startsAt) context.addIssue({ code: 'custom', path: ['endsAt'], message: 'Choose a time after the start.' });
  })
  .transform((policy) => ({ ...policy, areaValue: policy.areaType === 'ALL' ? null : policy.areaValue }));

export type DeliveryPolicyValues = z.input<typeof deliveryPolicySchema>;
export type DeliveryPolicyInput = z.output<typeof deliveryPolicySchema>;
