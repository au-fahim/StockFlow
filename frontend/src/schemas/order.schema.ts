import { z } from 'zod';

export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(1, 'Enter your order number.').toUpperCase(),
});

const returnLine = z
  .object({ orderItemId: z.string(), name: z.string(), returnable: z.number(), quantity: z.string() })
  .superRefine(({ quantity, returnable }, context) => {
    if (!/^\d*$/.test(quantity) || Number(quantity) > returnable) context.addIssue({ code: 'custom', path: ['quantity'], message: `Enter a number from 0 to ${returnable}.` });
  });

export const returnRequestSchema = z.object({
  items: z
    .array(returnLine)
    .refine((lines) => lines.some(({ quantity }) => Number(quantity) > 0), { path: [0, 'quantity'], error: 'Enter how many you are returning.' })
    .transform((lines) => lines.map(({ orderItemId, quantity }) => ({ orderItemId, quantity: Number(quantity) })).filter(({ quantity }) => quantity > 0)),
  reason: z.string().trim().min(5, 'Tell us why in at least 5 characters.').max(300, 'Use at most 300 characters.'),
});

export type TrackOrderValues = z.input<typeof trackOrderSchema>;
export type ReturnRequestValues = z.input<typeof returnRequestSchema>;
export type ReturnRequestInput = z.output<typeof returnRequestSchema> & { orderId: string };
