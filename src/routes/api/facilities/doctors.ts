import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { requireSessionOrganization } from '#/lib/auth-session'
import { listHospitalDoctors } from '#/services/facility.service'

export const Route = createFileRoute('/api/facilities/doctors')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const data = await listHospitalDoctors(organization)
          return json({ data })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch hospital doctors' },
            { status: 500 },
          )
        }
      },
    },
  },
})
