import z from 'zod';

const MAX_PAGE_SIZE = 100;

export interface IPaging {
  page: number;
  limit: number;
}

export const pageField = z.coerce.number().int().min(1).max(100_000).default(1);
export const limitField = (size: number) => z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(size);

/** `page` and `limit` of a request. Without them it gets the first page of `size` records. */
export const readPaging = (query: unknown, size: number): IPaging =>
  z.object({ page: pageField, limit: limitField(size) }).parse(query);

export const pageOf = ({ page, limit }: IPaging) => ({ skip: (page - 1) * limit, take: limit });

export const pageMeta = ({ page, limit }: IPaging, dataCount: number) => ({
  page,
  limit,
  dataCount,
  totalPages: Math.ceil(dataCount / limit),
});
