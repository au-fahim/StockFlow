import z from 'zod';

const password = z.string().min(8, 'Password needs at least 8 characters').max(72);
const email = z.email('A valid email is required').transform((v) => v.toLowerCase());

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email,
  password,
  phone: z.string().trim().max(20).optional(),
});

export const verifyRegistrationSchema = z.object({
  email,
  otp: z.string().regex(/^\d{6}$/, 'A six-digit verification code is required'),
});

export const resendRegistrationSchema = z.object({ email });

export const loginSchema = z.object({ email, password });

export const changePasswordSchema = z.object({
  currentPassword: password,
  newPassword: password,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  email,
  otp: z.string().regex(/^\d{6}$/, 'A six-digit reset code is required'),
  newPassword: password,
});

export const pendingRegistrationSchema = z.object({
  name: z.string(),
  email,
  phone: z.string(),
  passwordHash: z.string(),
  otpHash: z.string(),
  attempts: z.coerce.number().int(),
  lastSentAt: z.coerce.number().int(),
  requestId: z.string(),
});

export const pendingPasswordResetSchema = z.object({
  userId: z.uuid(),
  email,
  otpHash: z.string(),
  attempts: z.coerce.number().int(),
  lastSentAt: z.coerce.number().int(),
  requestId: z.string(),
});
