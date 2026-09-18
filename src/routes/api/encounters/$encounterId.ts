import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { updateEncounterStatus } from '#/services/encounter.service'

const updateSchema = z.object({
  status: z.enum([
    'planned',
    'arrived',
    'triaged',
    'in-progress',
    'onleave',
    'finished',
    'cancelled',
  ]),
})

export const Route = createFileRoute('/api/encounters/$encounterId')({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = updateSchema.parse(body)

          const updated = await updateEncounterStatus(
            organization,
            params.encounterId,
            parsed.status,
          )

          return json({ data: updated })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to update encounter' },
            { status: 500 },
          )
        }
      },
    },
  },
})
