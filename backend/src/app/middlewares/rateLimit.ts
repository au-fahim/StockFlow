import type { Request, RequestHandler } from 'express';
import status from 'http-status';
import { redis } from '../lib/redis';
import AppError from '../utils/appError';

const memory = new Map<string, { count: number; until: number }>();

async function hit(key: string, windowSeconds: number) {
  if (redis) {
    try {
      const result = await redis.multi().set(key, 0, 'EX', windowSeconds, 'NX').incr(key).exec();
      return Number(result?.[1]?.[1]);
    } catch {
      // Redis is down: fall back to process memory.
    }
  }
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.until < now) {
    memory.set(key, { count: 1, until: now + windowSeconds * 1000 });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export const rateLimit =
  (name: string, max: number, windowSeconds: number, by: (req: Request) => string | undefined = (req) => req.ip): RequestHandler =>
  (req, _res, next) => {
    hit(`rate:${name}:${by(req)}`, windowSeconds)
      .then((count) =>
        next(count > max ? new AppError(status.TOO_MANY_REQUESTS, 'Too many requests') : undefined),
      )
      .catch(next);
  };
