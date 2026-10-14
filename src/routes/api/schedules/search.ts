import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import type { SatusehatOrganization } from '#/config/account-seed'
import { resolveTenantFromHost } from '#/lib/tenant'
import { searchPublicSchedules } from '#/services/schedule.service'

const searchQuerySchema = z.object({
  date: z.string().min(1).default(() => new Date().toISOString().split('T')[0]),
  query: z.string().optional(),
  poli: z.string().optional(),
  specialization: z.string().optional(),
  org: z.enum(['A', 'B']).optional(),
})

export const Route = createFileRoute('/api/schedules/search')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url)
          const rawParams = {
            date: url.searchParams.get('date') || new Date().toISOString().split('T')[0],
            query: url.searchParams.get('query') || undefined,
            poli: url.searchParams.get('poli') || undefined,
            specialization: url.searchParams.get('specialization') || undefined,
            org: url.searchParams.get('org') || undefined,
          }

          const parsed = searchQuerySchema.safeParse(rawParams)
          if (!parsed.success) {
            return json(
              { error: 'Invalid search parameters', details: parsed.error.format() },
              { status: 400 },
            )
          }

          let organization: SatusehatOrganization = parsed.data.org as SatusehatOrganization
          if (!organization) {
            const tenant = resolveTenantFromHost(request.headers.get('host'), url.searchParams)
            organization = tenant.organization
          }

          const data = await searchPublicSchedules(organization, {
            date: parsed.data.date,
            query: parsed.data.query,
            poli: parsed.data.poli,
            specialization: parsed.data.specialization,
          })

          return json({ data })
        } catch (error) {
          const status =
            error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
              ? error.status
              : 500
          return json(
            { error: error instanceof Error ? error.message : 'Failed to search schedules' },
            { status },
          )
        }
      },
    },
  },
})
