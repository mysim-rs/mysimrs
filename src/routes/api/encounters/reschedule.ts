import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { logger } from '#/lib/logger'
import { publicRescheduleRateLimitStatus } from '#/lib/public-reschedule-rate-limit'
import { resolveTenantFromHost } from '#/lib/tenant'
import {
  AppointmentRescheduleError,
  publicRescheduleInputSchema,
} from '#/types/appointment-reschedule'
import { reschedulePublicAppointment } from '#/services/appointment-reschedule.service'

export const Route = createFileRoute('/api/encounters/reschedule')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url)
        const host =
          request.headers.get('x-forwarded-host') || request.headers.get('host')
        const tenant = resolveTenantFromHost(
          host || url.hostname,
          url.searchParams,
        )
        const limitStatus = await publicRescheduleRateLimitStatus(
          request,
          tenant.organization,
        )
        if (limitStatus) {
          return json(
            { error: 'Permintaan tidak dapat diproses saat ini' },
            { status: limitStatus },
          )
        }

        const parsed = publicRescheduleInputSchema.safeParse(
          await request.json().catch(() => null),
        )
        if (!parsed.success) {
          logger.warn('appointment.reschedule_request_invalid', {
            organization: tenant.organization,
          })
          return json({ error: 'Data permintaan tidak valid' }, { status: 400 })
        }

        try {
          const data = await reschedulePublicAppointment(
            tenant.organization,
            parsed.data,
          )
          return json({ data })
        } catch (error) {
          if (error instanceof AppointmentRescheduleError) {
            logger.warn('appointment.reschedule_rejected', {
              organization: tenant.organization,
              status: error.status,
            })
            return json({ error: error.message }, { status: error.status })
          }
          logger.error('appointment.reschedule_failed', {
            organization: tenant.organization,
          })
          return json(
            { error: 'Kunjungan tidak dapat dipindahkan saat ini' },
            { status: 500 },
          )
        }
      },
    },
  },
})
