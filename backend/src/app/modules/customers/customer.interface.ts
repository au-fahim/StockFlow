import type z from 'zod';
import type {
  addressSchema,
  updateAddressSchema,
  updateProfileSchema,
} from './customer.validation';

export type TUpdateProfile = z.infer<typeof updateProfileSchema>;
export type TAddress = z.infer<typeof addressSchema>;
export type TUpdateAddress = z.infer<typeof updateAddressSchema>;
