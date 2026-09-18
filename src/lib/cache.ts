import { getRedisClient } from './redis'
import { logger } from './logger'

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedisClient()

  if (!redis) return null

  try {
    const value = await redis.get(key)
    logger.debug('cache.get', { key, hit: value !== null })
    return value === null ? null : (JSON.parse(value) as T)
  } catch (error) {
    logger.error('cache.get.error', { key, error: String(error) })
    return null
  }
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds = 60,
): Promise<void> {
  const redis = getRedisClient()

  if (!redis) return

  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds)
    logger.success('cache.set', { key, ttlSeconds })
  } catch (error) {
    logger.error('cache.set.error', { key, error: String(error) })
  }
}

export async function cacheDelete(key: string): Promise<void> {
  const redis = getRedisClient()

  if (!redis) return

  try {
    await redis.del(key)
    logger.info('cache.delete', { key })
  } catch (error) {
    logger.error('cache.delete.error', { key, error: String(error) })
  }
}
