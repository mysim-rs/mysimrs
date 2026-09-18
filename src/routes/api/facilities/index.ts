import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { createFacility, listFacilities } from '#/services/facility.service'

const createFacilitySchema = z.object({
  name: z.string().min(2),
  identifier: z.string().min(2),
  description: z.string().optional(),
  physicalType: z.string().optional(),
  doctorIds: z.array(z.string()).optional(),
})

export const Route = createFileRoute('/api/facilities/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const data = await listFacilities(organization)
          return json({ data })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch facilities' },
            { status: 500 },
          )
        }
      },
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = createFacilitySchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid facility payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const created = await createFacility(organization, parsed.data)
          return json({ data: created }, { status: 201 })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to create facility' },
            { status: 500 },
          )
        }
      },
    },
  },
})
