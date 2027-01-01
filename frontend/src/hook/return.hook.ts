'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as returnApi from '@/api/return.api';
import { notify } from '@/libs/notify';
import { orderKeys, returnKeys } from '@/libs/query-keys';

export function useMyReturns() {
  return useQuery({ queryKey: returnKeys.mine(), queryFn: returnApi.getMyReturns, staleTime: 0 });
}

export function useRequestReturn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: returnApi.requestReturn,
    onSuccess: () => notify.success('Return requested'),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
        queryClient.invalidateQueries({ queryKey: returnKeys.all }),
      ]),
  });
}
