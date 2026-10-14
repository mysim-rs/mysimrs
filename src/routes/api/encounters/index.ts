import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  createEncounter,
  createEncounterSchema,
  listEncounters,
} from '#/services/encounter.service'

const querySchema = z.object({
  locationIdentifier: z.string().optional(),
  encounterType: z.enum(['ambulatory', 'inpatient']).optional(),
  ward: z.string().optional(),
  patientId: z.string().optional(),
  date: z.string().optional(),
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
          const { organization } = await requireSessionOrganization(request)
          const query = querySchema.parse(
            Object.fromEntries(new URL(request.url).searchParams),
          )
          const data = await listEncounters(organization, query)
          return json({ data })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch encounters' },
            { status: 500 },
          )
        }
      },
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = createEncounterSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid encounter payload', issues: parsed.error.issues },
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
            { error: error instanceof Error ? error.message : 'Failed to create encounter' },
            { status },
          )
        }
      },
    },
  },
})
