import { Redis } from 'ioredis';
import config from '../config';

export const redis = config.redis_url
  ? new Redis(config.redis_url, { maxRetriesPerRequest: 1 })
  : null;
redis?.on('error', (error: Error) => console.error('Redis:', error.message));
