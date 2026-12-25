import z from 'zod';

const password = z.string().min(8, 'Password needs at least 8 characters').max(72);
const email = z.email('A valid email is required').transform((v) => v.toLowerCase());

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email,
  password,
  phone: z.string().trim().max(20).optional(),
});
export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().max(72),
  newPassword: password,
});
