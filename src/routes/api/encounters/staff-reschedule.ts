import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { requireSessionOrganization } from '#/lib/auth-session'
import { logger } from '#/lib/logger'
import { assertAuthorizedStaff } from '#/services/schedule.service'
import {
  listStaffReschedulableAppointments,
  rescheduleStaffAppointment,
} from '#/services/appointment-reschedule.service'
import { staffRescheduleInputSchema } from '#/types/appointment-reschedule'

async function requireRescheduleStaff(request: Request) {
  const { session, organization } = await requireSessionOrganization(request)
  const userObj = session.user
  const userRole =
    'role' in userObj && typeof userObj.role === 'string'
      ? userObj.role
      : undefined
  assertAuthorizedStaff(userRole)
  return { session, organization }
}

function errorResponse(error: unknown) {
  const status =
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof error.status === 'number'
      ? error.status
      : 500
  const message =
    status === 500
      ? 'Kunjungan tidak dapat dipindahkan saat ini'
      : status === 403
        ? 'Staf tidak berwenang memindahkan kunjungan'
        : error instanceof Error
          ? error.message
          : 'Kunjungan tidak dapat dipindahkan'
  if (status >= 500) {
    logger.error('appointment.reschedule_staff_failed', { status })
  } else {
    logger.warn('appointment.reschedule_staff_rejected', { status })
  }
  return json({ error: message }, { status })
}

export const Route = createFileRoute('/api/encounters/staff-reschedule')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { session, organization } =
            await requireRescheduleStaff(request)
          const data = await listStaffReschedulableAppointments(organization)
          logger.debug('appointment.reschedule_staff_candidates_loaded', {
            organization,
            staffId: session.user.id,
            count: data.length,
          })
          return json({ data })
        } catch (error) {
          return errorResponse(error)
        }
      },
      POST: async ({ request }) => {
        try {
          const { session, organization } =
            await requireRescheduleStaff(request)
          const parsed = staffRescheduleInputSchema.safeParse(
            await request.json().catch(() => null),
          )
          if (!parsed.success) {
            logger.warn('appointment.reschedule_staff_request_invalid', {
              organization,
              staffId: session.user.id,
            })
            return json(
              { error: 'Data permintaan tidak valid' },
              { status: 400 },
            )
          }

          const data = await rescheduleStaffAppointment(
            organization,
            parsed.data,
            session.user.id,
          )
          return json({ data })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
