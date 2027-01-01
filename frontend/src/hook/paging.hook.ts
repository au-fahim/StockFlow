'use client';

import { useState } from 'react';

/** The open page of a list. Name what is shown, such as its search or branch: when that changes, the first page opens. */
export function usePaging(list = '') {
  const [paging, setPaging] = useState({ list, page: 1 });
  return {
    page: paging.list === list ? paging.page : 1,
    goTo: (page: number) => setPaging({ list, page }),
  };
}
