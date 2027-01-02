'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as returnApi from '@/api/return.api';
import { notify } from '@/libs/notify';
import { orderKeys, returnKeys } from '@/libs/query-keys';

const PAGE_SIZE = 5;

export function useMyReturns(page: number) {
  const paging = { page, limit: PAGE_SIZE };
  return useQuery({ queryKey: returnKeys.mine(paging), queryFn: () => returnApi.getMyReturns(paging), placeholderData: keepPreviousData, staleTime: 0 });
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
