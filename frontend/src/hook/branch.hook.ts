'use client';

import { useMutation, useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import * as branchApi from '@/api/branch.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { branchesQuery } from '@/hook/business.hook';
import { notify } from '@/libs/notify';
import { businessKeys } from '@/libs/query-keys';
import type { BranchInput } from '@/schemas/branch.schema';
import type { Branch } from '@/types/business.type';

const bothLists = ([active, inactive]: UseQueryResult<Branch[]>[]) => ({
  data: active.data && inactive.data && [...active.data, ...inactive.data],
  error: active.error ?? inactive.error,
  isFetching: active.isFetching || inactive.isFetching,
  refetch: () => Promise.all([active.refetch(), inactive.refetch()]),
});

/** Every branch, the active ones first. The API answers for one status at a time. */
export function useBranches() {
  const { id } = usePortalBusiness();
  return useQueries({ queries: [branchesQuery(id, 'ACTIVE'), branchesQuery(id, 'INACTIVE')], combine: bothLists });
}

export function useBranch(branchId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.branch(id, branchId), queryFn: () => branchApi.getBranch(id, branchId) });
}

/** Pass the branch to change it, or null to create one. */
export function useSaveBranch(branch: Branch | null) {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: BranchInput) => (branch ? branchApi.updateBranch(id, branch.id, values) : branchApi.createBranch(id, values)),
    onSuccess: () => {
      notify.success(branch ? 'Branch updated.' : 'Branch created.');
      return queryClient.invalidateQueries({ queryKey: businessKeys.branches(id) });
    },
  });
}

/** Opens a closed branch and closes an open one. */
export function useToggleBranch() {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id: branchId, status }: Branch) => (status === 'ACTIVE' ? branchApi.deactivateBranch : branchApi.reactivateBranch)(id, branchId),
    onSuccess: (_result, { name, status }) => notify.success(`${name} was ${status === 'ACTIVE' ? 'deactivated' : 'reactivated'}.`),
    // Closing a branch also ends the assignments of its team.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: businessKeys.branches(id) }),
        queryClient.invalidateQueries({ queryKey: businessKeys.members(id) }),
      ]),
  });
}
