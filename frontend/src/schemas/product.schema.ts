import { z } from 'zod';
import { errorMessage } from '@/libs/api';
import type { Attributes } from '@/types/product.type';
import { parseAttributes } from '@/utils/attributes';
import { isWebAddress, nullableText, requiredText } from './shared';

const MAX_PRICE = 9_999_999_999.99;
const IMAGE_RULE = 'Enter an address that starts with http:// or https://.';

const isPrice = (value: string) => /^\d+(\.\d{1,2})?$/.test(value);
export const price = z
  .string()
  .trim()
  .refine(isPrice, 'Enter a price such as 120 or 99.50.')
  .refine((value) => !isPrice(value) || Number(value) <= MAX_PRICE, 'This price is too high.')
  .transform(Number);
const optionalPrice = z.string().trim().transform((value) => value || null).pipe(price.nullable());

/** One "Name: value" per line. Lines that were not edited keep the type they had in `saved`. */
export const attributesText = (saved?: Attributes | null) =>
  z.string().transform((value, context) => {
    try {
      return parseAttributes(value, saved);
    } catch (error) {
      context.addIssue({ code: 'custom', message: errorMessage(error) });
      return z.NEVER;
    }
  });

const name = requiredText(1, 160, 'Enter the product name.');
export const sku = requiredText(1, 100, 'Enter a SKU.');
export const chosenCategory = z.string().min(1, 'Choose a category.');

export const variantFields = z.object({
  variantName: requiredText(1, 160, 'Enter the variant name.'),
  basePrice: price,
  barcode: nullableText(100),
});
export const pricedVariant = variantFields.extend({ costPrice: optionalPrice });

/** The short form of the catalog: a product with its first variant and image. */
export const catalogProductSchema = (savedImage: string) =>
  z.object({
    name,
    sku,
    categoryId: chosenCategory,
    ...variantFields.shape,
    // The demo products use files of the website itself, which the API accepts only while they stay as they are.
    imageUrl: z.string().trim().refine((value) => !value || value === savedImage || isWebAddress(value), IMAGE_RULE),
  });

export const productDetailsSchema = z.object({
  name,
  sku,
  categoryId: chosenCategory,
  description: nullableText(10_000),
});

export const variantSchema = (saved?: Attributes | null) => pricedVariant.extend({ attributes: attributesText(saved) });

export const productImageSchema = z.object({
  url: z.string().trim().min(1, 'Upload an image or enter its address.').refine((value) => !value || isWebAddress(value), IMAGE_RULE),
});

export const categorySchema = z.object({
  name: requiredText(1, 100, 'Enter the category name.'),
  /** Empty for the top level. */
  parentId: z.string().transform((value) => value || null),
});

export type CatalogProductValues = z.input<ReturnType<typeof catalogProductSchema>>;
export type CatalogProductInput = z.output<ReturnType<typeof catalogProductSchema>>;
export type ProductDetailsValues = z.input<typeof productDetailsSchema>;
export type ProductDetailsInput = z.output<typeof productDetailsSchema>;
export type VariantValues = z.input<ReturnType<typeof variantSchema>>;
export type VariantInput = z.output<ReturnType<typeof variantSchema>>;
export type CategoryInput = z.output<typeof categorySchema>;
