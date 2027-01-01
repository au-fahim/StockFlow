import { z } from 'zod';

const email = z.email('Enter a valid email address.');
const newPassword = z.string().min(8, 'Use at least 8 characters.').max(72, 'Use at most 72 characters.');
const otp = z.string().regex(/^\d{6}$/, 'Enter the six-digit code.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email,
  phone: z.string().trim().max(20, 'Use at most 20 characters.'),
  password: newPassword,
});

export const verifyEmailSchema = z.object({ otp });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ otp, newPassword, confirmPassword: z.string().min(1, 'Repeat the new password.') })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The two passwords do not match.',
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword,
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
