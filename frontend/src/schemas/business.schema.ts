import { z } from 'zod';
import { requiredText, text } from './shared';

const MAX_RETURN_DAYS = 365;
export const MAX_BANNERS = 8;
export const MAX_GROUP_PRODUCTS = 20;

export const businessSettingsSchema = z.object({
  name: requiredText(1, 160, 'Enter the business name.'),
  slug: requiredText(1, 160, 'Enter the store address.').regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens.'),
  returnWindowDays: z
    .string()
    .trim()
    .refine((value) => /^\d{1,3}$/.test(value) && Number(value) <= MAX_RETURN_DAYS, `Enter a number from 0 to ${MAX_RETURN_DAYS}.`)
    .transform(Number),
});

const webAddress = z.url({ protocol: /^https?$/ });
/** Uploaded images have a full address; the demo images are files of the website itself. */
export const isImageAddress = (value: string) => webAddress.safeParse(value).success || /^\/(?!\/)[\w./-]{1,499}$/.test(value);

const IMAGE_RULE = 'Enter an address that starts with http://, https:// or /.';
const optionalImage = z.string().trim().refine((value) => !value || isImageAddress(value), IMAGE_RULE).transform((value) => value || null);

/** Refuses addresses such as javascript: that would run code in a customer's browser. */
const isSafeLink = (value: string) => /^(https?|mailto|tel):/i.test(value) || !/^[^/?#]*:/.test(value);

const bannerSchema = z.object({
  id: z.string(),
  title: requiredText(1, 140, 'Enter a title.'),
  subtitle: text(300),
  imageUrl: z.string().trim().min(1, 'Upload an image or enter its address.').refine((value) => !value || isImageAddress(value), IMAGE_RULE),
  href: requiredText(1, 500, 'Enter a link.').refine(isSafeLink, 'Enter a link that starts with /, http:// or https://.'),
  ctaLabel: requiredText(1, 60, 'Enter the button label.'),
});

const banners = z.array(bannerSchema).max(MAX_BANNERS);
const group = z.array(z.string()).max(MAX_GROUP_PRODUCTS, `Choose at most ${MAX_GROUP_PRODUCTS} products.`);

export const storefrontSettingsSchema = z.object({
  name: requiredText(1, 120, 'Enter the website name.'),
  logoUrl: optionalImage,
  faviconUrl: optionalImage,
  description: text(500),
  heroSlides: banners,
  promoCards: banners,
  homeSections: z.object({ highlighted: group, trending: group, newArrivals: group, mostWanted: group, hotSelling: group }),
  managerMemberIds: z.array(z.string()),
});

export type BusinessSettingsValues = z.input<typeof businessSettingsSchema>;
export type BusinessSettingsInput = z.output<typeof businessSettingsSchema>;
export type StorefrontSettingsValues = z.input<typeof storefrontSettingsSchema>;
type StorefrontSettingsOutput = z.output<typeof storefrontSettingsSchema>;
/** Only an Admin may send who else can edit the storefront. */
export type StorefrontSettingsInput = Omit<StorefrontSettingsOutput, 'managerMemberIds'> & Partial<Pick<StorefrontSettingsOutput, 'managerMemberIds'>>;
