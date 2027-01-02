import { api } from '@/libs/api';
import type { BranchInput } from '@/schemas/branch.schema';
import type { Branch, BranchStatus } from '@/types/business.type';

const base = (businessId: string) => `/businesses/${businessId}/branches`;

export const getBranches = (businessId: string, status: BranchStatus) => api<Branch[]>(`${base(businessId)}?status=${status}`);

export const getBranch = (businessId: string, branchId: string) => api<Branch>(`${base(businessId)}/${branchId}`);

export const createBranch = (businessId: string, values: BranchInput) => api<Branch>(base(businessId), 'POST', values);

export const updateBranch = (businessId: string, branchId: string, values: BranchInput) =>
  api<Branch>(`${base(businessId)}/${branchId}`, 'PATCH', values);

export const deactivateBranch = (businessId: string, branchId: string) => api(`${base(businessId)}/${branchId}/deactivate`, 'POST');

export const reactivateBranch = (businessId: string, branchId: string) => api(`${base(businessId)}/${branchId}/reactivate`, 'POST');
