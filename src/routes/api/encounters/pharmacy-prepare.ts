import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { preparePharmacyMedication } from '#/services/encounter.service'

const pharmacyPrepareSchema = z.object({
  encounterId: z.string().uuid(),
})

export const Route = createFileRoute('/api/encounters/pharmacy-prepare')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = pharmacyPrepareSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid pharmacy prepare payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const result = await preparePharmacyMedication(
            organization,
            parsed.data.encounterId,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to prepare pharmacy medication',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
