import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  ScheduleNotFoundError,
  UnauthorizedScheduleError,
  createScheduleOverride,
  listScheduleOverrides,
} from '#/services/schedule.service'

const createScheduleOverrideSchema = z.object({
  scheduleId: z.string().uuid(),
  overrideDate: z.string().min(1),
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

export const Route = createFileRoute('/api/schedules/overrides/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const url = new URL(request.url)
          const scheduleId = url.searchParams.get('scheduleId') || undefined
          const overrideDate = url.searchParams.get('overrideDate') || undefined

          const data = await listScheduleOverrides(organization, {
            scheduleId,
            overrideDate,
          })
          return json({ data })
        } catch (error) {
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
                  : 'Failed to fetch schedule overrides',
            },
            { status },
          )
        }
      },
      POST: async ({ request }) => {
        try {
          const { session, organization } =
            await requireSessionOrganization(request)
          const userRole = session.user.role

          const body = await request.json()
          const parsed = createScheduleOverrideSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid create schedule override payload',
                details: parsed.error.format(),
              },
              { status: 400 },
            )
          }

          const created = await createScheduleOverride(
            organization,
            parsed.data,
            userRole,
          )
          return json({ data: created }, { status: 201 })
        } catch (error) {
          if (error instanceof UnauthorizedScheduleError) {
            return json({ error: error.message }, { status: 403 })
          }
          if (error instanceof ScheduleNotFoundError) {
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
                  : 'Failed to create schedule override',
            },
            { status },
          )
        }
      },
    },
  },
})
