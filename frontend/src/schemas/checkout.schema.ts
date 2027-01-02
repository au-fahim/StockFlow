import { z } from 'zod';

/** What the customer picks at checkout, turned into what the server expects. */
export const checkoutSchema = z
  .object({
    fulfillment: z.enum(['PICKUP', 'DELIVERY']),
    branchId: z.string(),
    addressId: z.string(),
    payWith: z.enum(['CASH', 'stripe', 'sslcommerz']),
  })
  .superRefine(({ fulfillment, branchId, addressId }, context) => {
    if (fulfillment === 'PICKUP' && !branchId) context.addIssue({ code: 'custom', path: ['branchId'], message: 'Choose a branch.' });
    if (fulfillment === 'DELIVERY' && !addressId) context.addIssue({ code: 'custom', path: ['addressId'], message: 'Choose an address.' });
  })
  .transform(({ fulfillment, branchId, addressId, payWith }) =>
    fulfillment === 'PICKUP'
      ? { fulfillmentType: fulfillment, branchId, paymentMethod: payWith === 'CASH' ? ('PAY_AT_PICKUP' as const) : ('ONLINE' as const) }
      : { fulfillmentType: fulfillment, addressId, paymentMethod: payWith === 'CASH' ? ('COD' as const) : ('ONLINE' as const) },
  );

export type CheckoutValues = z.input<typeof checkoutSchema>;
export type CheckoutChoice = z.output<typeof checkoutSchema>;
