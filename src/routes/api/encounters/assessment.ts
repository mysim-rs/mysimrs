import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  doctorAssessmentInputSchema,
  submitDoctorAssessment,
} from '#/services/encounter.service'

export const Route = createFileRoute('/api/encounters/assessment')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = doctorAssessmentInputSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid assessment payload', issues: parsed.error.issues },
              { status: 400 },
            )
          }

          const result = await submitDoctorAssessment(organization, parsed.data)
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to submit assessment',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
