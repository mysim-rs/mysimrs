import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { reportPharmacyIssue } from '#/services/encounter.service'

const pharmacyIssueSchema = z.object({
  encounterId: z.string().uuid(),
  issueMessage: z.string().min(1),
})

export const Route = createFileRoute('/api/encounters/pharmacy-issue')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = pharmacyIssueSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid pharmacy issue payload', issues: parsed.error.issues },
              { status: 400 },
            )
          }

          const result = await reportPharmacyIssue(
            organization,
            parsed.data.encounterId,
            parsed.data.issueMessage,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to report pharmacy issue',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
