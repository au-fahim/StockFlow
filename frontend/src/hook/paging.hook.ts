'use client';

import { useState } from 'react';
import type { PageMeta } from '@/libs/api';

/** The open page of a list. Name what is shown, such as its search or branch: when that changes, the first page opens. */
export function usePaging(list = '') {
  const [paging, setPaging] = useState({ list, page: 1 });
  return {
    page: paging.list === list ? paging.page : 1,
    goTo: (page: number) => setPaging({ list, page }),
  };
}

interface PagedList {
  data?: { meta?: PageMeta };
  isPlaceholderData: boolean;
}

/** Opens the last page when the open one is gone. That happens when its only record no longer matches the filters. */
export function useExistingPage({ data, isPlaceholderData }: PagedList, { page, goTo }: ReturnType<typeof usePaging>) {
  const last = isPlaceholderData ? 0 : data?.meta?.totalPages ?? 0;
  if (last > 0 && page > last) goTo(last);
}
