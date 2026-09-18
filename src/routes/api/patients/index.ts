import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  createPatient,
  PatientSyncError,
  listPatients,
  patientPayloadSchema,
} from '#/services/patient.service'

const querySchema = z.object({
  name: z.string().optional(),
  nik: z.string().optional(),
  satusehatId: z.string().optional(),
})

function errorResponse(error: unknown) {
  if (error instanceof PatientSyncError) {
    return json(
      { error: error.message, patientId: error.patientId },
      { status: error.status },
    )
  }

  if (error instanceof Error && 'status' in error) {
    return json({ error: error.message }, { status: error.status as number })
  }

  return json({ error: 'Internal server error' }, { status: 500 })
}

export const Route = createFileRoute('/api/patients/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const query = querySchema.parse(
            Object.fromEntries(new URL(request.url).searchParams),
          )
          return json({
            data: await listPatients(organization, query),
          })
        } catch (error) {
          return errorResponse(error)
        }
      },
      POST: async ({ request }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const parsed = patientPayloadSchema.safeParse(await request.json())

          if (!parsed.success) {
            return json(
              { error: 'Invalid Patient payload', issues: parsed.error.issues },
              { status: 400 },
            )
          }

          return json(
            { data: await createPatient(organization, parsed.data) },
            { status: 201 },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
