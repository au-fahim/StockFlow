import { z } from 'zod';
import { nullableText, requiredText } from './shared';

export const branchSchema = z.object({
  name: requiredText(1, 160, 'Enter the branch name.'),
  code: requiredText(1, 40, 'Enter a short code for the branch.').regex(/^[A-Za-z0-9_-]*$/, 'Use only letters, numbers, hyphens and underscores.'),
  address: nullableText(500),
  phone: nullableText(40),
});

export type BranchValues = z.input<typeof branchSchema>;
export type BranchInput = z.output<typeof branchSchema>;
