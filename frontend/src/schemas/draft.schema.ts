import { z } from 'zod';
import type { Attributes } from '@/types/product.type';
import { attributesText, chosenCategory, pricedVariant, sku } from './product.schema';
import { isWebAddress, nullableText, requiredText, text } from './shared';

const MAX_TAGS = 30;
const MAX_TAG_LENGTH = 80;

/** An empty optional field is left out of the request, because the API refuses empty text. */
const optional = (max: number) => text(max).transform((value) => value || undefined);

export const generateDraftSchema = z
  .object({
    text: optional(2000),
    imageUrl: z
      .string()
      .trim()
      .refine((value) => !value || (isWebAddress(value) && /^https:/i.test(value)), 'Enter an address that starts with https://.')
      .transform((value) => value || undefined),
    categoryId: optional(100),
    brandHint: optional(120),
    modelHint: optional(120),
  })
  .refine((value) => value.text || value.imageUrl, { path: ['text'], message: 'Describe the product or add an image.' });

const tags = z
  .string()
  .transform((value) => value.split(',').map((tag) => tag.trim()).filter(Boolean))
  .refine((list) => list.length <= MAX_TAGS, `Use at most ${MAX_TAGS} tags.`)
  .refine((list) => list.every((tag) => tag.length <= MAX_TAG_LENGTH), `Use at most ${MAX_TAG_LENGTH} characters for each tag.`);

export const draftContentSchema = (saved: Attributes | null) =>
  z.object({
    title: requiredText(1, 160, 'Enter a title.'),
    categoryId: z.string().transform((value) => value || null),
    description: nullableText(10_000),
    attributes: attributesText(saved),
    tags,
    seoTitle: nullableText(160),
    seoDescription: nullableText(320),
  });

/** Every variant gets the attributes of the draft. */
export const approveDraftSchema = (attributes: Attributes | null) =>
  z.object({
    sku,
    categoryId: chosenCategory,
    variants: z.array(pricedVariant.transform((variant) => ({ ...variant, attributes }))).min(1).max(100),
    note: optional(1000),
  });

export type GenerateDraftInput = z.output<typeof generateDraftSchema>;
export type DraftContentValues = z.input<ReturnType<typeof draftContentSchema>>;
export type DraftContentInput = z.output<ReturnType<typeof draftContentSchema>>;
export type ApproveDraftInput = z.output<ReturnType<typeof approveDraftSchema>>;
