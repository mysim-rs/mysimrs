import { createHash } from 'node:crypto'

import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { getRedisClient } from '#/lib/redis'
import { resolveTenantFromHost } from '#/lib/tenant'
import {
  PublicRescheduleError,
  reschedulePublicAppointment,
} from '#/services/appointment-reschedule.service'

const requestSchema = z.object({
  nik: z.string().min(1),
  birthDate: z.string().date(),
  queueNumber: z.string().min(1),
  encounterId: z.string().uuid(),
  targetScheduleId: z.string().uuid(),
  targetBookingDate: z.string().date(),
})

async function attemptLimitStatus(request: Request): Promise<429 | 503 | null> {
  const redis = getRedisClient()
  if (!redis) return 503

  const address =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  const key = createHash('sha256').update(address).digest('hex')
  try {
    const attempts = Number(
      await redis.eval(
        "local attempts = redis.call('INCR', KEYS[1]); if attempts == 1 then redis.call('EXPIRE', KEYS[1], 900) end; return attempts",
        1,
        `public-reschedule:${key}`,
      ),
    )
    return attempts <= 5 ? null : 429
  } catch {
    return 503
  }
}

export const Route = createFileRoute('/api/encounters/reschedule')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const limitStatus = await attemptLimitStatus(request)
        if (limitStatus) {
          return json(
            { error: 'Permintaan tidak dapat diproses saat ini' },
            { status: limitStatus },
          )
        }

        const parsed = requestSchema.safeParse(
          await request.json().catch(() => null),
        )
        if (!parsed.success) {
          return json({ error: 'Data permintaan tidak valid' }, { status: 400 })
        }

        try {
          const url = new URL(request.url)
          const host =
            request.headers.get('x-forwarded-host') ||
            request.headers.get('host')
          const tenant = resolveTenantFromHost(
            host || url.hostname,
            url.searchParams,
          )
          const data = await reschedulePublicAppointment(
            tenant.organization,
            parsed.data,
          )
          return json({ data })
        } catch (error) {
          if (error instanceof PublicRescheduleError) {
            return json({ error: error.message }, { status: error.status })
          }
          return json(
            { error: 'Kunjungan tidak dapat dipindahkan saat ini' },
            { status: 500 },
          )
        }
      },
    },
  },
})
