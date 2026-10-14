import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  ScheduleOverrideNotFoundError,
  UnauthorizedScheduleError,
  updateScheduleOverride,
} from '#/services/schedule.service'

const updateScheduleOverrideSchema = z.object({
  id: z.string().uuid(),
  isClosed: z.boolean().optional(),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .nullable(),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .nullable(),
  replacementDoctorId: z.string().optional().nullable(),
  replacementDoctorName: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
})

export const Route = createFileRoute('/api/schedules/overrides/update')({
  server: {
    handlers: {
      PUT: async ({ request }) => {
        try {
          const { session, organization } =
            await requireSessionOrganization(request)
          const userRole = session.user.role

          const body = await request.json()
          const parsed = updateScheduleOverrideSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid update schedule override payload',
                details: parsed.error.format(),
              },
              { status: 400 },
            )
          }

          const { id, ...updateData } = parsed.data
          const updated = await updateScheduleOverride(
            organization,
            id,
            updateData,
            userRole,
          )
          return json({ data: updated })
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
                  : 'Failed to update schedule override',
            },
            { status },
          )
        }
      },
    },
  },
})
