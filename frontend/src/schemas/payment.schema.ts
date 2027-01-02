import { z } from 'zod';
import { requiredText } from './shared';

const reason = requiredText(3, 300, 'Enter a reason of at least 3 characters.');

/** `most` is what can still be refunded. */
export const refundRequestSchema = (most: number) =>
  z.object({
    amount: z
      .string()
      .trim()
      .refine((value) => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) >= 0.01 && Number(value) <= most, `Enter an amount from 0.01 to ${most.toFixed(2)}.`)
      .transform(Number),
    reason,
  });

export const reconcileSchema = z.object({ status: z.enum(['PAID', 'FAILED']), reason });

export type RefundRequestInput = z.output<ReturnType<typeof refundRequestSchema>>;
export type ReconcileInput = z.output<typeof reconcileSchema>;
export type ReconcileValues = z.input<typeof reconcileSchema>;
