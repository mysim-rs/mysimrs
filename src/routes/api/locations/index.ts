import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { getPoliklinikList } from '#/config/poliklinik'
import { requireSessionOrganization } from '#/lib/auth-session'

export const Route = createFileRoute('/api/locations/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const locations = getPoliklinikList(organization)
          return json({ data: locations })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to fetch locations' },
            { status: 500 },
          )
        }
      },
    },
  },
})
