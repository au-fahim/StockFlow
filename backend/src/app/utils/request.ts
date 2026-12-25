import type { Request } from 'express';
import status from 'http-status';
import z from 'zod';
import AppError from './appError';

export const uuidParam = (req: Request, name: string) => z.uuid().parse(req.params[name]);

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const pageMeta = ({ page, limit }: { page: number; limit: number }, dataCount: number) => ({
  page,
  limit,
  dataCount,
  totalPages: Math.ceil(dataCount / limit),
});

/** Clients send the same key when they retry, so a retry cannot create a second order. */
export function idempotencyKey(req: Request) {
  const key = req.get('Idempotency-Key')?.trim();
  if (!key || key.length < 8 || key.length > 100) {
    throw new AppError(status.BAD_REQUEST, 'Idempotency-Key header (8 to 100 characters) required');
  }
  return key;
}
