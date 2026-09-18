import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { rejectIncomingReferral } from '#/services/encounter.service'

const referralRejectSchema = z.object({
  encounterId: z.string().uuid(),
  rejectionReason: z.string().min(1, 'Alasan penolakan wajib diisi'),
})

export const Route = createFileRoute('/api/encounters/referral-reject')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = referralRejectSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid referral reject payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const result = await rejectIncomingReferral(
            organization,
            parsed.data.encounterId,
            parsed.data.rejectionReason,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to reject referral',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
