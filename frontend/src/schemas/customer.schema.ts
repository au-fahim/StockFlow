import { z } from 'zod';
import type { CustomerAddress } from '@/types/customer.type';

const PHONE = /^\+?[0-9]{6,15}$/;
const phoneMessage = 'Enter 6 to 15 digits, without spaces.';

const required = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `Use at most ${max} characters.`);
/** An empty optional field is left out of the request, because the API refuses empty text. */
const optional = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).transform((value) => value || undefined);

export const profileSchema = z.object({
  name: required(2, 80, 'Enter your name.'),
  phone: z.string().trim().refine((value) => !value || PHONE.test(value), phoneMessage).transform((value) => value || null),
});

export const addressSchema = z.object({
  label: optional(30),
  recipientName: required(2, 80, 'Enter the name of the person who receives the order.'),
  phone: z.string().trim().regex(PHONE, phoneMessage),
  city: required(2, 60, 'Enter the city.'),
  line1: required(5, 200, 'Enter the road, house and area.'),
  line2: optional(200),
  region: optional(60),
  postalCode: optional(12),
});

/** The API cannot empty a saved field, so say so instead of silently keeping the old value. */
export const editAddressSchema = (saved: CustomerAddress | null) =>
  addressSchema.superRefine((value, context) => {
    for (const name of ['label', 'line2', 'region', 'postalCode'] as const) {
      if (saved?.[name] && !value[name]) {
        context.addIssue({ code: 'custom', path: [name], message: 'This can be changed but not emptied. To clear it, remove this address and add it again.' });
      }
    }
  });

export type ProfileInput = z.output<typeof profileSchema>;
export type AddressValues = z.input<typeof addressSchema>;
export type AddressInput = z.output<typeof addressSchema>;
