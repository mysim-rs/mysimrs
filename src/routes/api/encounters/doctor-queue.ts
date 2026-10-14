import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { formatDateString } from '#/helpers/schedule-date.helper'
import {
  handleApiError,
  requireDoctorSessionOrganization,
} from '#/lib/auth-session'
import { logger } from '#/lib/logger'
import { listDoctorQueue } from '#/services/doctor-queue.service'

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((date) => {
    const parsedDate = new Date(`${date}T00:00:00`)
    return (
      !Number.isNaN(parsedDate.getTime()) &&
      formatDateString(parsedDate) === date
    )
  })

const querySchema = z.object({
  date: dateSchema.optional(),
  locationIdentifier: z.string().optional(),
  scheduleId: z.string().uuid().optional(),
  sessionCode: z.string().min(1).optional(),
  status: z
    .enum([
      'planned',
      'arrived',
      'triaged',
      'in-progress',
      'onleave',
      'finished',
      'cancelled',
    ])
    .optional(),
})

export const Route = createFileRoute('/api/encounters/doctor-queue')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization, doctorId } =
            await requireDoctorSessionOrganization(request)
          const parsed = querySchema.safeParse(
            Object.fromEntries(new URL(request.url).searchParams),
          )
          if (!parsed.success) {
            return json(
              {
                error: 'Invalid doctor queue filters',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const queue = await listDoctorQueue(
            organization,
            doctorId,
            parsed.data,
          )
          return json(queue)
        } catch (error) {
          logger.error('doctor_queue.request_failed', {
            error: error instanceof Error ? error.message : String(error),
          })
          const result = handleApiError(error, 'Failed to fetch doctor queue')
          return json(result.body, { status: result.status })
        }
      },
    },
  },
})
