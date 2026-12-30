import { redis } from './redis';

/** Short-TTL read cache for public catalog and policy data. Never use it to validate stock. */
export async function cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>) {
  if (!redis) return load();
  try {
    const hit = await redis.get(`catalog:${key}`);
    if (hit) return JSON.parse(hit) as T;
  } catch {
    return load();
  }
  const value = await load();
  await redis.set(`catalog:${key}`, JSON.stringify(value), 'EX', ttlSeconds).catch(() => undefined);
  return value;
}

/** Call after a committed product, price, offer, listing or stock change. */
export async function invalidateCatalog() {
  if (!redis) return;
  const keys = await redis.keys('catalog:*').catch(() => [] as string[]);
  if (keys.length) await redis.del(...keys).catch(() => undefined);
}
