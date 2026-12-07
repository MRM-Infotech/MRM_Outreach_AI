import { Redis } from '@upstash/redis';

/**
 * Upstash REST Redis client.
 * Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN from process.env.
 */
export const redis = Redis.fromEnv();
