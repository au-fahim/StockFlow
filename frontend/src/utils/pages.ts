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

export const pageMeta = (wanted: number, limit: number, dataCount: number): PageMeta => {
  const totalPages = Math.ceil(dataCount / limit);
  return { page: Math.max(1, Math.min(wanted, totalPages)), limit, dataCount, totalPages };
};

/** One page of a list that is already loaded, in the same form as the API sends it. */
export const pageOf = <T>(items: T[], wanted: number, limit: number): Required<Page<T>> => {
  const meta = pageMeta(wanted, limit, items.length);
  return { data: items.slice((meta.page - 1) * limit, meta.page * limit), meta };
};
