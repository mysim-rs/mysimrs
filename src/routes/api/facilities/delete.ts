import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { deleteFacility } from '#/services/facility.service'

const deleteFacilitySchema = z.object({
  id: z.string().uuid(),
})

export const Route = createFileRoute('/api/facilities/delete')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = deleteFacilitySchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid delete facility payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const result = await deleteFacility(organization, parsed.data.id)
          return json({ data: result })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to delete facility' },
            { status: 500 },
          )
        }
      },
    },
  },
})
