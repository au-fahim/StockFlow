import { z } from 'zod';
import type { PosProduct } from '@/types/pos.type';
import { requiredText } from './shared';

/** The same numbers as the API: a mobile number of Bangladesh, or any other with its country code. */
const MOBILE = /^(?:(?:\+?88)?01[3-9]\d{8}|\+\d{7,15})$/;

export const barcodeSchema = z.object({ code: z.string().trim().min(1, 'Scan or enter a barcode.') });

export const saleSchema = z.object({
  items: z
    .array(z.object({ product: z.custom<PosProduct>(), quantity: z.number() }))
    .min(1)
    .transform((lines) => lines.map(({ product, quantity }) => ({ variantId: product.variantId, quantity }))),
  customerName: requiredText(2, 100, 'Enter the name of the customer.'),
  customerPhone: z.string().trim().refine((value) => MOBILE.test(value.replace(/[\s()-]/g, '')), 'Enter a mobile number, such as 01712345678.'),
});

export type SaleValues = z.input<typeof saleSchema>;
export type SaleLine = SaleValues['items'][number];
export type SaleInput = z.output<typeof saleSchema>;
