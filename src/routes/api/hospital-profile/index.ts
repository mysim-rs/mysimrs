import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import { getHospitalProfile, updateHospitalProfile } from '#/services/facility.service'

const updateHospitalProfileSchema = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  active: z.boolean().optional(),
})

export const Route = createFileRoute('/api/hospital-profile/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const data = await getHospitalProfile(organization)
          return json({ data })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch hospital profile' },
            { status: 500 },
          )
        }
      },
      PUT: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const body = await request.json()
          const parsed = updateHospitalProfileSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid hospital profile payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const updated = await updateHospitalProfile(organization, parsed.data)
          return json({ data: updated })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to update hospital profile' },
            { status: 500 },
          )
        }
      },
    },
  },
})
