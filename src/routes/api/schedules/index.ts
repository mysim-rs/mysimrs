import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  UnauthorizedScheduleError,
  createSchedule,
  listSchedules,
} from '#/services/schedule.service'

const createScheduleSchema = z.object({
  doctorId: z.string().min(1),
  doctorName: z.string().optional(),
  facilityId: z.string().uuid(),
  facilityName: z.string().optional(),
  facilityIdentifier: z.string().optional(),
  dayOfWeek: z.number().int().min(1).max(7),
  sessionLabel: z.string().min(1),
  sessionCode: z.string().min(1),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  quota: z.number().int().min(1),
  status: z.enum(['active', 'inactive']).optional(),
})

export const Route = createFileRoute('/api/schedules/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const url = new URL(request.url)
          const doctorId = url.searchParams.get('doctorId') || undefined
          const facilityId = url.searchParams.get('facilityId') || undefined
          const dayOfWeekParam = url.searchParams.get('dayOfWeek')
          const dayOfWeek = dayOfWeekParam ? parseInt(dayOfWeekParam, 10) : undefined
          const status = url.searchParams.get('status') || undefined

          const data = await listSchedules(organization, {
            doctorId,
            facilityId,
            dayOfWeek,
            status,
          })
          return json({ data })
        } catch (error) {
          const status =
            error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
              ? error.status
              : 500
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch schedules' },
            { status },
          )
        }
      },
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
          const parsed = createScheduleSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid schedule payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const created = await createSchedule(organization, parsed.data, userRole)
          return json({ data: created }, { status: 201 })
        } catch (error) {
          if (error instanceof UnauthorizedScheduleError) {
            return json({ error: error.message }, { status: 403 })
          }
          const status =
            error && typeof error === 'object' && 'status' in error
              ? (error.status as number)
              : 500
          return json(
            { error: error instanceof Error ? error.message : 'Failed to create schedule' },
            { status },
          )
        }
      },
    },
  },
})
