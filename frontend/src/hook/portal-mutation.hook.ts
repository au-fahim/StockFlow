'use client';

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';

/**
 * A change to the open business. Afterwards it loads the `affected` data again, also when the change was refused,
 * because somebody else may have changed the same thing in the meantime.
 */
export function usePortalMutation<Variables = void, Result = unknown>(
  mutationFn: (businessId: string, variables: Variables) => Promise<Result>,
  success: (variables: Variables, result: Result) => string,
  affected: (businessId: string) => QueryKey[],
) {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => mutationFn(id, variables),
    onSuccess: (result, variables) => notify.success(success(variables, result)),
    onSettled: () => Promise.all(affected(id).map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
