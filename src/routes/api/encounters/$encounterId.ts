import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { handleApiError, requireSessionOrganization } from '#/lib/auth-session'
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
          const result = handleApiError(error, 'Failed to update encounter')
          return json(result.body, { status: result.status })
        }
      },
    },
  },
})
