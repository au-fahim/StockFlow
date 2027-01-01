import type { PageMeta } from '@/libs/api';

const MAX_PAGE_SIZE = 100;

interface Page<T> {
  data: T[];
  meta?: PageMeta;
}

/** Every record of a list. The API sends at most 100 at a time. */
export async function allPages<T>(load: (paging: { page: number; limit: number }) => Promise<Page<T>>) {
  const first = await load({ page: 1, limit: MAX_PAGE_SIZE });
  const pages = first.meta?.totalPages ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => load({ page: index + 2, limit: MAX_PAGE_SIZE })));
  return [first, ...rest].flatMap(({ data }) => data);
}

/** One page of a list that is already loaded, in the same form as the API sends it. */
export const pageOf = <T>(items: T[], wanted: number, limit: number): Required<Page<T>> => {
  const totalPages = Math.ceil(items.length / limit);
  const page = Math.max(1, Math.min(wanted, totalPages));
  return { data: items.slice((page - 1) * limit, page * limit), meta: { page, limit, dataCount: items.length, totalPages } };
};
