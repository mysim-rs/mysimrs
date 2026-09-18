import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { acceptIncomingReferral } from '#/services/encounter.service'

const referralAcceptSchema = z.object({
  encounterId: z.string().uuid(),
  confirmedSchedule: z.string().optional(),
})

export const Route = createFileRoute('/api/encounters/referral-accept')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = referralAcceptSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid referral accept payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const result = await acceptIncomingReferral(
            organization,
            parsed.data.encounterId,
            parsed.data.confirmedSchedule,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to accept referral',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
