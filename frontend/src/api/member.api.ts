import { api } from '@/libs/api';
import type { AssignmentDatesInput, BranchSuspensionInput, TeamAccountInput } from '@/schemas/member.schema';
import type { BranchTeamAssignment, BusinessMember, MemberAssignment, MemberFilters, Suspension } from '@/types/member.type';

const base = (businessId: string) => `/businesses/${businessId}`;

export const getMembers = (businessId: string, filters: MemberFilters) => {
  const query = new URLSearchParams({ ...filters }).toString();
  return api<BusinessMember[]>(`${base(businessId)}/members${query && `?${query}`}`);
};

/** The backend reads any member through the admins route, not only Admins. */
export const getMember = (businessId: string, memberId: string) => api<BusinessMember>(`${base(businessId)}/admins/${memberId}`);

export const createMember = (businessId: string, values: TeamAccountInput) => api(`${base(businessId)}/members`, 'POST', values);

/** Without `branchId` the whole business is meant. */
export const suspendMember = (businessId: string, memberId: string, values: BranchSuspensionInput | { reason: string }) =>
  api(`${base(businessId)}/members/${memberId}/suspend`, 'POST', values);

export const reactivateMember = (businessId: string, memberId: string, branchId: string | null) =>
  api(`${base(businessId)}/members/${memberId}/reactivate`, 'POST', branchId ? { branchId } : {});

export const getSuspensions = (businessId: string, memberId: string) => api<Suspension[]>(`${base(businessId)}/members/${memberId}/suspensions`);

export const getMemberAssignments = (businessId: string, memberId: string) =>
  api<MemberAssignment[]>(`${base(businessId)}/members/${memberId}/assignments`);

export const getBranchTeam = (businessId: string, branchId: string) =>
  api<BranchTeamAssignment[]>(`${base(businessId)}/branches/${branchId}/assignments`);

export const assignMember = (businessId: string, branchId: string, businessMemberId: string) =>
  api(`${base(businessId)}/branches/${branchId}/assignments`, 'POST', { businessMemberId });

export const updateAssignment = (businessId: string, assignmentId: string, values: AssignmentDatesInput) =>
  api(`${base(businessId)}/branch-assignments/${assignmentId}`, 'PATCH', values);

export const endAssignment = (businessId: string, assignmentId: string) => api(`${base(businessId)}/branch-assignments/${assignmentId}/end`, 'POST');

export const addAdmin = (businessId: string, email: string) => api(`${base(businessId)}/admins`, 'POST', { email });

export const makeManager = (businessId: string, memberId: string) => api(`${base(businessId)}/admins/${memberId}`, 'PATCH', { role: 'MANAGER' });

export const suspendAdmin = (businessId: string, memberId: string, reason: string) =>
  api(`${base(businessId)}/admins/${memberId}/suspend`, 'POST', { reason });

export const reactivateAdmin = (businessId: string, memberId: string) => api(`${base(businessId)}/admins/${memberId}/reactivate`, 'POST');

export const deactivateAdmin = (businessId: string, memberId: string) => api(`${base(businessId)}/admins/${memberId}/deactivate`, 'POST');

export const removeAdmin = (businessId: string, memberId: string) => api(`${base(businessId)}/admins/${memberId}`, 'DELETE');
