import Redis from 'ioredis'

import { logger } from './logger'

let redis: Redis | undefined

export function getRedisClient() {
  const url = process.env.REDIS_URL

  if (!url) {
    logger.warn('redis.disabled', { reason: 'REDIS_URL is not configured' })
    return null
  }

  if (!redis) {
    redis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    })
    redis.on('connect', () => logger.success('redis.connected'))
    redis.on('error', (error) =>
      logger.error('redis.error', { error: error.message }),
    )
  }

  return redis
}
