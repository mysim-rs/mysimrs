import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  ScheduleOverrideNotFoundError,
  UnauthorizedScheduleError,
  deleteScheduleOverride,
} from '#/services/schedule.service'

const deleteScheduleOverrideSchema = z.object({
  id: z.string().uuid(),
})

export const Route = createFileRoute('/api/schedules/overrides/delete')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { session, organization } =
            await requireSessionOrganization(request)
          const userRole = session.user.role

          const body = await request.json()
          const parsed = deleteScheduleOverrideSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid delete schedule override payload',
                details: parsed.error.format(),
              },
              { status: 400 },
            )
          }

          const result = await deleteScheduleOverride(
            organization,
            parsed.data.id,
            userRole,
          )
          return json({ data: result })
        } catch (error) {
          if (error instanceof UnauthorizedScheduleError) {
            return json({ error: error.message }, { status: 403 })
          }
          if (error instanceof ScheduleOverrideNotFoundError) {
            return json({ error: error.message }, { status: 404 })
          }
          const status =
            error &&
            typeof error === 'object' &&
            'status' in error &&
            typeof error.status === 'number'
              ? error.status
              : 500
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to delete schedule override',
            },
            { status },
          )
        }
      },
    },
  },
})
