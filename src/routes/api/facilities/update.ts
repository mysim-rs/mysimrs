import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { updateFacility } from '#/services/facility.service'

const updateFacilitySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).optional(),
  identifier: z.string().min(2).optional(),
  description: z.string().optional(),
  physicalType: z.string().optional(),
  status: z.enum(['active', 'suspended', 'inactive']).optional(),
  doctorIds: z.array(z.string()).optional(),
})

export const Route = createFileRoute('/api/facilities/update')({
  server: {
    handlers: {
      PUT: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = updateFacilitySchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid update facility payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const { id, ...updateData } = parsed.data
          const updated = await updateFacility(organization, id, updateData)
          return json({ data: updated })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to update facility' },
            { status: 500 },
          )
        }
      },
    },
  },
})
