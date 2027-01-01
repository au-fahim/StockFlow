import { z } from 'zod';
import { price } from './product.schema';
import { email, MAX_QUANTITY, nullableText, requiredText, wholeNumber } from './shared';

export const supplierSchema = z.object({
  name: requiredText(1, 200, 'Enter the supplier name.'),
  contactName: nullableText(200),
  email: z.string().trim().transform((value) => value || null).pipe(email.max(320, 'Use at most 320 characters.').nullable()),
  phone: nullableText(40),
  address: nullableText(1000),
  notes: nullableText(2000),
});

export const newSupplierSchema = supplierSchema.omit({ address: true, notes: true });

const orderLine = z.object({
  variantId: z.string().min(1, 'Choose a product.'),
  quantity: wholeNumber(1, MAX_QUANTITY, 'Enter a whole number from 1.'),
  unitCost: price,
});

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Choose a supplier.'),
  destinationBranchId: z.string().min(1, 'Choose a branch.'),
  notes: nullableText(2000),
  items: z
    .array(orderLine)
    .min(1)
    .max(100)
    .superRefine((lines, context) => {
      lines.forEach(({ variantId }, index) => {
        if (variantId && lines.findIndex((line) => line.variantId === variantId) < index) context.addIssue({ code: 'custom', path: [index, 'variantId'], message: 'This product is already in the order.' });
      });
    }),
});

export type SupplierValues = z.input<typeof supplierSchema>;
export type SupplierInput = z.output<typeof supplierSchema>;
export type NewSupplierInput = z.output<typeof newSupplierSchema>;
export type PurchaseOrderValues = z.input<typeof purchaseOrderSchema>;
export type PurchaseOrderInput = z.output<typeof purchaseOrderSchema>;
