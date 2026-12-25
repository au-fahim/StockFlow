import z from 'zod';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const phone = z.string().trim().regex(/^\+?[0-9]{6,15}$/, 'Invalid phone number');

export const updateProfileSchema = z
  .object({ name: text(2, 80).optional(), phone: phone.nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const addressSchema = z.object({
  label: text(1, 30).optional(),
  recipientName: text(2, 80),
  phone,
  line1: text(5, 200),
  line2: text(1, 200).optional(),
  city: text(2, 60),
  region: text(1, 60).optional(),
  postalCode: text(1, 12).optional(),
});
export const updateAddressSchema = addressSchema.partial();
