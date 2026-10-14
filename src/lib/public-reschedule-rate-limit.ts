import { createHash } from 'node:crypto'

import type { SatusehatOrganization } from '#/config/account-seed'
import { getRedisClient } from './redis'
import { logger } from './logger'

export async function publicRescheduleRateLimitStatus(
  request: Request,
  organization: SatusehatOrganization,
): Promise<429 | 503 | null> {
  const redis = getRedisClient()
  if (!redis) {
    logger.error('appointment.reschedule_rate_limit_unavailable', {
      organization,
    })
    return 503
  }

  const address =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  const addressHash = createHash('sha256').update(address).digest('hex')
  try {
    const attempts = Number(
      await redis.eval(
        "local attempts = redis.call('INCR', KEYS[1]); if attempts == 1 then redis.call('EXPIRE', KEYS[1], 900) end; return attempts",
        1,
        `public-reschedule:${organization}:${addressHash}`,
      ),
    )
    const limited = attempts > 5
    logger.debug('appointment.reschedule_rate_limit_checked', {
      organization,
      limited,
    })
    if (!limited) return null

    logger.warn('appointment.reschedule_rate_limited', { organization })
    return 429
  } catch {
    logger.error('appointment.reschedule_rate_limit_unavailable', {
      organization,
    })
    return 503
  }
}
