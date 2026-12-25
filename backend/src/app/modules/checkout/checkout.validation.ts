import z from 'zod';
import { itemsSchema } from '../orders/order.validation';

export const checkoutSchema = z.discriminatedUnion('fulfillmentType', [
  z.object({
    fulfillmentType: z.literal('PICKUP'),
    branchId: z.uuid(),
    paymentMethod: z.enum(['PAY_AT_PICKUP', 'ONLINE']),
    items: itemsSchema.optional(),
  }),
  z.object({
    fulfillmentType: z.literal('DELIVERY'),
    addressId: z.uuid(),
    paymentMethod: z.enum(['COD', 'ONLINE']),
    items: itemsSchema.optional(),
  }),
]);
