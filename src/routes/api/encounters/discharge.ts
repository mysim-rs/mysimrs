import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { dischargeInpatient } from '#/services/encounter.service'

const dischargeSchema = z.object({
  encounterId: z.string().uuid(),
})

export const Route = createFileRoute('/api/encounters/discharge')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = dischargeSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid discharge payload', issues: parsed.error.issues },
              { status: 400 },
            )
          }

          const result = await dischargeInpatient(organization, parsed.data.encounterId)
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to discharge inpatient encounter',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
