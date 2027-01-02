import { z } from 'zod';

const PRICE = /^\d{1,8}(\.\d{1,2})?$/;

export const isPrice = (value: string) => PRICE.test(value);

const price = z.string().trim().refine((value) => !value || isPrice(value), 'Enter a price such as 500 or 499.50.');

export const priceFilterSchema = z.object({ min: price, max: price });

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose how many stars you give.').max(5),
  comment: z.string().trim().max(1000, 'Use at most 1000 characters.').transform((value) => value || undefined),
});

export type PriceFilterValues = z.input<typeof priceFilterSchema>;
export type ReviewValues = z.input<typeof reviewSchema>;
export type ReviewInput = z.output<typeof reviewSchema>;
