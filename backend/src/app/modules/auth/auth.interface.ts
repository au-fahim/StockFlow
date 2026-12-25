import type z from 'zod';
import type { changePasswordSchema, loginSchema, registerSchema } from './auth.validation';

export type TRegisterPayload = z.infer<typeof registerSchema>;
export type TLoginPayload = z.infer<typeof loginSchema>;
export type TChangePasswordPayload = z.infer<typeof changePasswordSchema>;

export interface IDevice {
  userAgent: string;
  ipAddress: string;
}
