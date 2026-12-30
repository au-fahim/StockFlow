import { Redis } from 'ioredis';
import config from '../config';
import AppError from '../utils/appError';
import status from 'http-status';

if (!config.redis_url) {
  throw new AppError(status.CONFLICT, "Redis Url is missing on env")
}

export const redis = new Redis(config.redis_url, { maxRetriesPerRequest: 1 })
redis?.on('error', (error: Error) => console.error('Redis:', error.message));
