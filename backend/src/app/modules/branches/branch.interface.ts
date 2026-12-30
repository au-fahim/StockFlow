import type z from 'zod';
import type {
  branchListQuerySchema,
  createBranchSchema,
  updateBranchSchema,
} from './branch.validation';

export type TCreateBranchPayload = z.infer<typeof createBranchSchema>;
export type TUpdateBranchPayload = z.infer<typeof updateBranchSchema>;
export type TBranchListQuery = z.infer<typeof branchListQuerySchema>;
