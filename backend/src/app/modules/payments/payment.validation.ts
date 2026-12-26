import { z } from 'zod';

export const paymentIdSchema = z.uuid('Payment ID must be a valid UUID');
export const orderIdSchema = z.uuid('Order ID must be a valid UUID');
export const reconcilePaymentSchema = z.object({ status: z.enum(['PAID', 'FAILED']), reason: z.string().trim().min(3).max(500) }).strict();
