'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as memberApi from '@/api/member.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';
import { businessKeys } from '@/libs/query-keys';
import type { AssignmentDatesInput, BranchSuspensionInput, TeamAccountInput } from '@/schemas/member.schema';
import type { BusinessMember, MemberFilters } from '@/types/member.type';

interface Target {
  id: string;
  name: string;
}

export function useMembers(filters: MemberFilters = {}, enabled = true) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.memberList(id, filters), queryFn: () => memberApi.getMembers(id, filters), enabled });
}

export function useMember(memberId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.member(id, memberId), queryFn: () => memberApi.getMember(id, memberId) });
}

export function useMemberAssignments(memberId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.memberAssignments(id, memberId), queryFn: () => memberApi.getMemberAssignments(id, memberId) });
}

export function useSuspensions(memberId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.memberSuspensions(id, memberId), queryFn: () => memberApi.getSuspensions(id, memberId) });
}

export function useBranchTeam(branchId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.branchTeam(id, branchId), queryFn: () => memberApi.getBranchTeam(id, branchId) });
}

const useTeamMutation = <Variables,>(
  mutationFn: (businessId: string, variables: Variables) => Promise<unknown>,
  success: (variables: Variables) => string,
) => {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => mutationFn(id, variables),
    onSuccess: (_result, variables) => notify.success(success(variables)),
    // Also after a refusal: somebody else may have changed the same person in the meantime.
    onSettled: () => queryClient.invalidateQueries({ queryKey: businessKeys.members(id) }),
  });
};

export const useCreateMember = () =>
  useTeamMutation(
    (businessId, values: TeamAccountInput) => memberApi.createMember(businessId, values),
    () => 'Team account created. Its initial password should be shared securely with that person.',
  );

export const useSuspendMember = () =>
  useTeamMutation(
    (businessId, { member, reason }: { member: Target; reason: string }) => memberApi.suspendMember(businessId, member.id, { reason }),
    ({ member }) => `${member.name} was suspended.`,
  );

export const useSuspendAtBranch = () =>
  useTeamMutation(
    (businessId, { member, values }: { member: Target; values: BranchSuspensionInput }) => memberApi.suspendMember(businessId, member.id, values),
    ({ member }) => `${member.name} was suspended at the branch.`,
  );

/** Without a branch this ends a suspension of the whole business. */
export const useReactivateMember = () =>
  useTeamMutation(
    (businessId, { member, branchId }: { member: Target; branchId: string | null }) => memberApi.reactivateMember(businessId, member.id, branchId),
    ({ member }) => `${member.name} was reactivated.`,
  );

export const useAssignMember = (branchId: string) =>
  useTeamMutation(
    (businessId, memberId: string) => memberApi.assignMember(businessId, branchId, memberId),
    () => 'Team member assigned to this branch.',
  );

export const useUpdateAssignment = (assignmentId: string) =>
  useTeamMutation(
    (businessId, values: AssignmentDatesInput) => memberApi.updateAssignment(businessId, assignmentId, values),
    () => 'Assignment dates updated.',
  );

export const useEndAssignment = () =>
  useTeamMutation(
    (businessId, assignmentId: string) => memberApi.endAssignment(businessId, assignmentId),
    () => 'Assignment ended.',
  );

export const useAddAdmin = () =>
  useTeamMutation(
    (businessId, email: string) => memberApi.addAdmin(businessId, email),
    (email) => `${email} is now an Admin.`,
  );

export const useSuspendAdmin = () =>
  useTeamMutation(
    (businessId, { member, reason }: { member: Target; reason: string }) => memberApi.suspendAdmin(businessId, member.id, reason),
    ({ member }) => `${member.name} was suspended.`,
  );

const adminChanges = {
  demote: { send: memberApi.makeManager, result: 'is now a Manager' },
  deactivate: { send: memberApi.deactivateAdmin, result: 'was deactivated' },
  reactivate: { send: memberApi.reactivateAdmin, result: 'was reactivated' },
  remove: { send: memberApi.removeAdmin, result: 'was removed' },
};

export type AdminChange = keyof typeof adminChanges;

export const useChangeAdmin = () =>
  useTeamMutation(
    (businessId, { member, change }: { member: BusinessMember; change: AdminChange }) => adminChanges[change].send(businessId, member.id),
    ({ member, change }) => `${member.user.name} ${adminChanges[change].result}.`,
  );
