import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { logger } from '#/lib/logger'
import { TENANTS } from '#/lib/tenant'
import { expireNoShowEncounters } from '#/services/no-show-expiration.service'

export const Route = createFileRoute('/api/cron/no-show-expiration')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET
        if (!secret) {
          logger.error('encounter.no_show_cron_secret_missing')
          return json(
            { error: 'Cron authorization is not configured' },
            { status: 503 },
          )
        }
        if (request.headers.get('authorization') !== `Bearer ${secret}`) {
          logger.warn('encounter.no_show_cron_unauthorized')
          return json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          let expiredCount = 0
          for (const tenant of Object.values(TENANTS)) {
            expiredCount += await expireNoShowEncounters(tenant.organization)
          }
          return json({ expiredCount })
        } catch {
          return json({ error: 'No-show expiration failed' }, { status: 500 })
        }
      },
    },
  },
})
