import { z } from 'zod';
import { email, newPassword, reasonSchema, toIso } from './shared';

export const teamAccountSchema = z.object({
  email,
  password: newPassword,
  role: z.enum(['STAFF', 'MANAGER']),
});

export const addAdminSchema = z.object({ email: email.toLowerCase() });

export const assignMemberSchema = z.object({ memberId: z.string().min(1, 'Choose a team member.') });

export const assignmentDatesSchema = z
  .object({
    activeFrom: z.string().min(1, 'Choose when the assignment starts.').transform(toIso),
    activeTo: z.string().transform((value) => (value ? toIso(value) : null)),
  })
  .refine(({ activeFrom, activeTo }) => !activeTo || activeTo > activeFrom, { path: ['activeTo'], message: 'Choose a time after the start.' });

/** Managers must set an end time; it is optional for Admins. */
export const branchSuspensionSchema = (requireEnd: boolean) =>
  z.object({
    branchId: z.string().min(1, 'Choose a branch.'),
    endsAt: z
      .string()
      .refine((value) => value || !requireEnd, 'Choose when the suspension ends.')
      .refine((value) => !value || new Date(value) > new Date(), 'Choose a time in the future.')
      .transform((value) => (value ? toIso(value) : undefined)),
    ...reasonSchema.shape,
  });

export type TeamAccountInput = z.output<typeof teamAccountSchema>;
export type AssignmentDatesInput = z.output<typeof assignmentDatesSchema>;
export type BranchSuspensionInput = z.output<ReturnType<typeof branchSuspensionSchema>>;
