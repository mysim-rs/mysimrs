import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  ScheduleNotFoundError,
  UnauthorizedScheduleError,
  deleteSchedule,
} from '#/services/schedule.service'

const deleteScheduleSchema = z.object({
  id: z.string().uuid(),
})

export const Route = createFileRoute('/api/schedules/delete')({
  server: {
    handlers: {
      POST: async ({ request }) => {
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
          const parsed = deleteScheduleSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid delete schedule payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const result = await deleteSchedule(organization, parsed.data.id, userRole)
          return json({ data: result })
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
            { error: error instanceof Error ? error.message : 'Failed to delete schedule' },
            { status },
          )
        }
      },
    },
  },
})
