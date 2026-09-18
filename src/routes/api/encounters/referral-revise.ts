import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { reviseDoctorReferral } from '#/services/encounter.service'

const referralReviseSchema = z.object({
  encounterId: z.string().uuid(),
  targetHospital: z.string().optional(),
  targetPoli: z.string().optional(),
  schedule: z.string().optional(),
  referralReason: z.string().optional(),
  actionType: z.string().optional(),
})

export const Route = createFileRoute('/api/encounters/referral-revise')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = referralReviseSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              {
                error: 'Invalid referral revise payload',
                issues: parsed.error.issues,
              },
              { status: 400 },
            )
          }

          const result = await reviseDoctorReferral(
            organization,
            parsed.data.encounterId,
            parsed.data,
          )
          return json({ data: result }, { status: 200 })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to revise referral',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
