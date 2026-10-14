import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  ScheduleNotFoundError,
  UnauthorizedScheduleError,
  updateSchedule,
} from '#/services/schedule.service'

const updateScheduleSchema = z.object({
  id: z.string().uuid(),
  doctorId: z.string().optional(),
  doctorName: z.string().optional(),
  facilityId: z.string().uuid().optional(),
  facilityName: z.string().optional(),
  facilityIdentifier: z.string().optional(),
  dayOfWeek: z.number().int().min(1).max(7).optional(),
  sessionLabel: z.string().optional(),
  sessionCode: z.string().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  quota: z.number().int().min(1).optional(),
  status: z.enum(['active', 'inactive']).optional(),
})

export const Route = createFileRoute('/api/schedules/update')({
  server: {
    handlers: {
      PUT: async ({ request }) => {
        try {
          const { session, organization } = await requireSessionOrganization(request)
          const userObj = session.user
          const userRole =
            userObj &&
            typeof userObj === 'object' &&
            'role' in userObj &&
            typeof userObj.role === 'string'
              ? userObj.role
              : undefined

          const body = await request.json()
          const parsed = updateScheduleSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid update schedule payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const { id, ...updateData } = parsed.data
          const updated = await updateSchedule(organization, id, updateData, userRole)
          return json({ data: updated })
        } catch (error) {
          if (error instanceof UnauthorizedScheduleError) {
            return json({ error: error.message }, { status: 403 })
          }
          if (error instanceof ScheduleNotFoundError) {
            return json({ error: error.message }, { status: 404 })
          }
          const status =
            error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
              ? error.status
              : 500
          return json(
            { error: error instanceof Error ? error.message : 'Failed to update schedule' },
            { status },
          )
        }
      },
    },
  },
})
