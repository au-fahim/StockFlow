import { z } from 'zod';

const uuid = z.uuid('ID must be a valid UUID');
const quantity = z.number().int().min(1).max(10000);

export const addCartItemSchema = z.object({ branchId: uuid, variantId: uuid, quantity }).strict();
export const updateCartItemSchema = z.object({ quantity }).strict();
export const cartItemIdSchema = uuid;
export const addWishlistItemSchema = z.object({ variantId: uuid }).strict();
export const checkoutSchema = z.object({
  fulfillmentType: z.enum(['PICKUP', 'DELIVERY']),
  branchId: uuid.optional(),
  addressId: uuid.optional(),
  paymentMethod: z.enum(['PAY_AT_PICKUP', 'COD', 'ONLINE']),
}).strict().superRefine((value, context) => {
  if (value.fulfillmentType === 'PICKUP' && value.paymentMethod === 'COD') {
    context.addIssue({ code: 'custom', path: ['paymentMethod'], message: 'Pickup checkout uses PAY_AT_PICKUP or ONLINE' });
  }
  if (value.fulfillmentType === 'DELIVERY' && (!value.addressId || value.paymentMethod === 'PAY_AT_PICKUP')) {
    context.addIssue({ code: 'custom', path: ['addressId'], message: 'Delivery checkout requires an address and COD or ONLINE payment' });
  }
});

export type TAddCartItem = z.infer<typeof addCartItemSchema>;
export type TCheckout = z.infer<typeof checkoutSchema>;
