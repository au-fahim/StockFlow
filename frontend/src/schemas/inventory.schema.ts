import { z } from 'zod';
import { MAX_QUANTITY, requiredText, toIso, wholeNumber } from './shared';

export const stockAdjustmentSchema = z.object({
  /** Negative to remove stock. */
  requestedDelta: wholeNumber(-MAX_QUANTITY, MAX_QUANTITY, 'Enter a whole number, such as 5 or -2.').refine((value) => value !== 0, 'Enter a number other than 0.'),
  reason: requiredText(1, 1000, 'Enter a reason.'),
});

const moment = z.string().transform((value) => (value ? toIso(value) : undefined));

export const ledgerFilterSchema = z
  .object({ movementType: z.string().transform((value) => value || undefined), from: moment, to: moment })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ['to'], message: 'Choose a time after “From”.' });

export type StockAdjustmentInput = z.output<typeof stockAdjustmentSchema>;
export type LedgerFilterInput = z.output<typeof ledgerFilterSchema>;
