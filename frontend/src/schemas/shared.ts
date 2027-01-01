import { z } from 'zod';

/** Rules that several forms share. */
export const email = z.email('Enter a valid email address.');

export const newPassword = z.string().min(8, 'Use at least 8 characters.').max(72, 'Use at most 72 characters.');

export const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

export const requiredText = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `Use at most ${max} characters.`);

export const reasonSchema = z.object({ reason: requiredText(1, 1000, 'Enter a reason.') });

/** The most units the API accepts for one line. */
export const MAX_QUANTITY = 1_000_000;

/** A number field holds text, which the API needs as a number. */
export const wholeNumber = (min: number, max: number, message: string) =>
  z.string().trim().refine((value) => /^-?\d+$/.test(value) && Number(value) >= min && Number(value) <= max, message).transform(Number);

/** A date field has no time zone, and the API needs one. */
export const toIso = (value: string) => new Date(value).toISOString();

/** Empty text becomes null, which the API stores as "not set". */
export const nullableText = (max: number) => text(max).transform((value) => value || null);

const webAddress = z.url({ protocol: /^https?$/ });
export const isWebAddress = (value: string) => webAddress.safeParse(value).success;
