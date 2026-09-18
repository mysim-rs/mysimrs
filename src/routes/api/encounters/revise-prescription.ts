import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { reviseDoctorPrescription } from '#/services/encounter.service'

const revisePrescriptionSchema = z.object({
  encounterId: z.string().uuid(),
  revisedPrescription: z.string().min(1),
})

export const Route = createFileRoute('/api/encounters/revise-prescription')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = revisePrescriptionSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid revise prescription payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const result = await reviseDoctorPrescription(
            organization,
            parsed.data.encounterId,
            parsed.data.revisedPrescription,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to revise prescription',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
