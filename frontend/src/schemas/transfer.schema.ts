import { z } from 'zod';
import { MAX_QUANTITY, requiredText, wholeNumber } from './shared';

const chosenBranch = z.string().min(1, 'Choose a branch.');

export const transferSchema = z
  .object({
    sourceBranchId: chosenBranch,
    destinationBranchId: chosenBranch,
    variantId: z.string().min(1, 'Choose a product.'),
    quantity: wholeNumber(1, MAX_QUANTITY, 'Enter a whole number from 1.'),
    reason: requiredText(1, 1000, 'Enter a reason.'),
  })
  .transform(({ variantId, quantity, ...transfer }) => ({ ...transfer, items: [{ variantId, requestedQty: quantity }] }));

export type TransferInput = z.output<typeof transferSchema>;
