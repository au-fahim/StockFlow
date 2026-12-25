import type z from 'zod';
import type {
  changePasswordSchema,
  loginSchema,
  pendingRegistrationSchema,
  registerSchema,
  resendRegistrationSchema,
  verifyRegistrationSchema,
} from './auth.validation';

export type TRegisterPayload = z.infer<typeof registerSchema>;
export type TVerifyRegistrationPayload = z.infer<typeof verifyRegistrationSchema>;
export type TResendRegistrationPayload = z.infer<typeof resendRegistrationSchema>;
export type TLoginPayload = z.infer<typeof loginSchema>;
export type TChangePasswordPayload = z.infer<typeof changePasswordSchema>;
export type TPendingRegistration = z.infer<typeof pendingRegistrationSchema>;
export type TAuthTokens = { accessToken: string; refreshToken: string };

export interface IDevice {
  userAgent: string;
  ipAddress: string;
}
