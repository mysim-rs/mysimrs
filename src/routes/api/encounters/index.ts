import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { handleApiError, requireSessionOrganization } from '#/lib/auth-session'
import { logger } from '#/lib/logger'
import {
  createEncounter,
  createEncounterSchema,
  listEncounters,
} from '#/services/encounter.service'
import { listDoctorQueue } from '#/services/doctor-queue.service'

const querySchema = z.object({
  locationIdentifier: z.string().optional(),
  encounterType: z.enum(['ambulatory', 'inpatient']).optional(),
  ward: z.string().optional(),
  patientId: z.string().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  scheduleId: z.string().uuid().optional(),
  sessionCode: z.string().min(1).optional(),
  pharmacyQueue: z
    .union([z.boolean(), z.string()])
    .transform((val) => val === true || val === 'true')
    .optional(),
  pharmacyStatus: z.string().optional(),
  incomingReferrals: z
    .union([z.boolean(), z.string()])
    .transform((val) => val === true || val === 'true')
    .optional(),
  referralStatus: z.string().optional(),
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

export const Route = createFileRoute('/api/encounters/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { session, organization } =
            await requireSessionOrganization(request)
          const parsed = querySchema.safeParse(
            Object.fromEntries(new URL(request.url).searchParams),
          )
          if (!parsed.success) {
            return json(
              {
                error: 'Invalid encounter filters',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const query = parsed.data
          const role =
            'role' in session.user && typeof session.user.role === 'string'
              ? session.user.role
              : undefined
          const isDoctorQueueRequest =
            role === 'dokter' &&
            query.patientId === undefined &&
            query.encounterType === undefined &&
            query.ward === undefined &&
            query.pharmacyQueue === undefined &&
            query.pharmacyStatus === undefined &&
            query.incomingReferrals === undefined &&
            query.referralStatus === undefined
          const data = isDoctorQueueRequest
            ? (
                await listDoctorQueue(organization, session.user.id, {
                  date: query.date,
                  locationIdentifier: query.locationIdentifier,
                  patientId: query.patientId,
                  scheduleId: query.scheduleId,
                  sessionCode: query.sessionCode,
                  status: query.status,
                })
              ).data
            : await listEncounters(organization, query)
          return json({ data })
        } catch (error) {
          logger.error('encounter.list_failed', {
            error: error instanceof Error ? error.message : String(error),
          })
          const result = handleApiError(error, 'Failed to fetch encounters')
          return json(result.body, { status: result.status })
        }
      },
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = createEncounterSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid encounter payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const data = await createEncounter(organization, parsed.data)
          return json({ data }, { status: 201 })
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
                  : 'Failed to create encounter',
            },
            { status },
          )
        }
      },
    },
  },
})
